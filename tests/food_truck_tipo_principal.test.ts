import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { salvarFicha, validarTiposPrincipais } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck, motivoLimiteAgendamentoFoodTruck } from '../src/servicos/food_truck.js';
import { entrarNaFila, processarPrazos } from '../src/servicos/food_truck_automacao.js';
import { PARAMETROS_PADRAO } from '../src/servicos/food_truck_parametros.js';

const app = bancos.app;
/** 2031-03-12 é quarta-feira; o início da visita é 18h de Brasília. */
const DIA = '2031-03-12';
const vespera = (h: number) => new Date(Date.UTC(2031, 2, 11, h + 3, 0));

describe('Food Truck: um tipo principal por dia', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };

  /** Fornecedor aprovado, com ficha completa, categoria e tipos principais escolhidos. */
  async function fornecedor(slug: string, categoria: 'salgado' | 'doce' | 'livre', principais: string[]) {
    const u = await novoUsuario(slug);
    await adicionarParticipante(app, gestor, { email: u.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, u.id, {
      nome: slug, tipoComida: categoria, descricao: 'x', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
      cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
      tiposAlimento: principais, tiposPrincipais: principais,
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [u.id]);
    return u;
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
  });

  it('aceita de 1 a 2 tipos principais e recusa nenhum, três ou inválido', () => {
    expect(validarTiposPrincipais(['acai'])).toEqual(['acai']);
    expect(validarTiposPrincipais(['churros', 'pastel', 'churros'])).toEqual(['churros', 'pastel']);
    expect(() => validarTiposPrincipais([])).toThrow('tipo principal');
    expect(() => validarTiposPrincipais(['acai', 'pastel', 'pizza'])).toThrow('máximo 2');
    expect(() => validarTiposPrincipais(['inexistente'])).toThrow('válidos');
  });

  it('recusa o segundo Food Truck do mesmo tipo no dia, mesmo em vaga de outra categoria', async () => {
    // Um churros na vaga de doce e um churros-e-pastéis na de salgado seriam dois churros na mesma noite.
    const doce = await fornecedor('ft_churros_doce', 'doce', ['churros']);
    const salgado = await fornecedor('ft_churros_salgado', 'salgado', ['pastel', 'churros']);
    await agendarFoodTruck(app, org.id, { data: DIA, categoria: 'doce', nome: 'Churros', agendadoPor: doce.id });
    await expect(agendarFoodTruck(app, org.id, { data: DIA, categoria: 'salgado', nome: 'Churros e Pastéis', agendadoPor: salgado.id }))
      .rejects.toThrow('já tem um Food Truck de Churros');
    // A interface mostra o mesmo motivo antes de a pessoa tentar.
    expect(await motivoLimiteAgendamentoFoodTruck(app, org.id, salgado.id, DIA, PARAMETROS_PADRAO, '2031-03-01')).toContain('Churros');
  });

  it('deixa passar quem tem tipo principal diferente, ainda que venda o mesmo como acessório', async () => {
    const outro = await fornecedor('ft_pastel_puro', 'salgado', ['pastel']);
    // 'churros' está entre os tipos de comida de outro fornecedor do dia, mas não é o principal dele.
    await expect(agendarFoodTruck(app, org.id, { data: DIA, categoria: 'salgado', nome: 'Pastel', agendadoPor: outro.id }))
      .resolves.toBeTruthy();
  });

  it('não bloqueia ficha sem tipo principal, para a regra valer conforme as fichas forem classificadas', async () => {
    const dia = '2031-04-16';
    const a = await novoUsuario('ft_sem_tipo_a');
    const b = await novoUsuario('ft_sem_tipo_b');
    for (const u of [a, b]) {
      await adicionarParticipante(app, gestor, { email: u.email, papeis: ['food_truck'] });
      await salvarFicha(app, org.id, u.id, {
        nome: 'Sem tipo', tipoComida: 'salgado', descricao: 'x', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
        cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
        modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
      });
      await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [u.id]);
    }
    await agendarFoodTruck(app, org.id, { data: dia, categoria: 'salgado', nome: 'A', agendadoPor: a.id });
    await expect(agendarFoodTruck(app, org.id, { data: dia, categoria: 'salgado', nome: 'B', agendadoPor: b.id })).resolves.toBeTruthy();
  });
});

describe('Food Truck: vaga Diversos aberta à fila a 24 horas', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  const avisos: { para: string; assunto: string; texto: string }[] = [];
  const enviar = async (a: { para: string; assunto: string; texto: string }) => { avisos.push(a); };

  async function fornecedor(slug: string, categoria: 'salgado' | 'doce' | 'livre', principais: string[]) {
    const u = await novoUsuario(slug);
    await adicionarParticipante(app, gestor, { email: u.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, u.id, {
      nome: slug, tipoComida: categoria, descricao: 'x', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
      cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
      tiposAlimento: principais, tiposPrincipais: principais,
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [u.id]);
    return u;
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
  });

  it('agenda direto quem está na fila, avisa por e-mail e tira da fila', async () => {
    // Salgado lotado (2 vagas) e doce ocupado: quem chegar depois só cabe na vaga Diversos.
    const s1 = await fornecedor('dv_s1', 'salgado', ['pastel']);
    const s2 = await fornecedor('dv_s2', 'salgado', ['esfiha']);
    const d1 = await fornecedor('dv_d1', 'doce', ['acai']);
    const naFila = await fornecedor('dv_fila', 'salgado', ['pizza']);
    for (const [u, cat] of [[s1, 'salgado'], [s2, 'salgado'], [d1, 'doce']] as const) {
      await agendarFoodTruck(app, org.id, { data: DIA, categoria: cat, nome: 'X', agendadoPor: u.id });
    }
    await entrarNaFila(app, org.id, { usuarioId: naFila.id, data: DIA, categoria: 'salgado' });

    // Véspera, 18h: faltam exatamente 24 horas para o início da visita.
    const r = await processarPrazos(app, org.id, vespera(18), enviar);
    expect(r.promovidas).toBe(1);

    const visita = (await bancos.dono.query(
      "SELECT categoria, estado FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND data = $2 AND agendado_por = $3",
      [org.id, DIA, naFila.id])).rows[0];
    expect(visita).toMatchObject({ categoria: 'livre', estado: 'agendada' });
    const inscricao = (await bancos.dono.query(
      'SELECT estado FROM servicos.fila_espera_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [org.id, naFila.id])).rows[0];
    expect(inscricao.estado).toBe('aceita');
    const email = avisos.find((a) => a.assunto.includes('agendado'))!;
    expect(email.texto).toContain('saiu da fila de espera');
    // O aviso precisa deixar claro que cancelar não gera falta: o agendamento foi automático.
    expect(email.texto).toContain('Cancelar não gera falta');
  });

  it('não promove quem tem o mesmo tipo principal já agendado na data', async () => {
    const dia = '2031-05-14';
    const s1 = await fornecedor('dv2_s1', 'salgado', ['pastel']);
    const s2 = await fornecedor('dv2_s2', 'salgado', ['esfiha']);
    const d1 = await fornecedor('dv2_d1', 'doce', ['acai']);
    const mesmoTipo = await fornecedor('dv2_igual', 'salgado', ['pastel']);
    for (const [u, cat] of [[s1, 'salgado'], [s2, 'salgado'], [d1, 'doce']] as const) {
      await agendarFoodTruck(app, org.id, { data: dia, categoria: cat, nome: 'X', agendadoPor: u.id });
    }
    await entrarNaFila(app, org.id, { usuarioId: mesmoTipo.id, data: dia, categoria: 'salgado' });
    const r = await processarPrazos(app, org.id, new Date(Date.UTC(2031, 4, 13, 21, 0)), enviar);
    expect(r.promovidas).toBe(0);
    const visitas = (await bancos.dono.query(
      'SELECT count(*)::int AS n FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND data = $2 AND agendado_por = $3',
      [org.id, dia, mesmoTipo.id])).rows[0].n;
    expect(visitas).toBe(0);
  });

  it('não promove quando a vaga Diversos já está ocupada', async () => {
    const dia = '2031-06-11';
    const l1 = await fornecedor('dv3_livre', 'livre', ['hortifruti']);
    const s1 = await fornecedor('dv3_s1', 'salgado', ['pastel']);
    const s2 = await fornecedor('dv3_s2', 'salgado', ['esfiha']);
    const naFila = await fornecedor('dv3_fila', 'salgado', ['pizza']);
    await agendarFoodTruck(app, org.id, { data: dia, categoria: 'livre', nome: 'Hortifruti', agendadoPor: l1.id });
    for (const u of [s1, s2]) await agendarFoodTruck(app, org.id, { data: dia, categoria: 'salgado', nome: 'X', agendadoPor: u.id });
    await entrarNaFila(app, org.id, { usuarioId: naFila.id, data: dia, categoria: 'salgado' });
    const r = await processarPrazos(app, org.id, new Date(Date.UTC(2031, 5, 10, 21, 0)), enviar);
    expect(r.promovidas).toBe(0);
  });
});

// Um único fechamento: os dois blocos compartilham os mesmos pools.
afterAll(fecharBancos);
