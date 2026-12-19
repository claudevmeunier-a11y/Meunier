import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { agendarFoodTruck, vagasDoDia } from '../src/servicos/food_truck.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { processarPrazos } from '../src/servicos/food_truck_automacao.js';
import { PARAMETROS_PADRAO, parametrosFoodTruck, salvarParametros, textoRegraFaltas, type ParametrosFoodTruck } from '../src/servicos/food_truck_parametros.js';
import { republicarVisitasFuturas } from '../src/servicos/publicacao_agenda/visita.js';

const app = bancos.app;
const HOJE = '2033-01-01';
const brasilia = (d: number, h: number) => new Date(Date.UTC(2033, 0, d, h + 3, 1));

describe('parametrização do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let ft: { id: string; email: string };
  const com = (p: Partial<ParametrosFoodTruck>): ParametrosFoodTruck => ({ ...PARAMETROS_PADRAO, ...p });
  const salvar = (p: Partial<ParametrosFoodTruck>) => salvarParametros(app, gestor, com(p), HOJE);
  const agendar = (data: string) => agendarFoodTruck(app, org.id, { data, categoria: 'doce', nome: 'Truck', agendadoPor: ft.id, agora: brasilia(1, 9) });
  const estado = async (id: string) => (await comOrganizacao(app, org.id, (c) => c.query('SELECT estado FROM servicos.agendamentos_food_truck WHERE id = $1', [id]))).rows[0].estado;

  beforeAll(async () => {
    org = await novaOrganizacao();
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    for (const m of ['portal_morador', 'cadastro_basico']) await definirModulo(bancos.plataforma, org.id, m, true);
    ft = await novoUsuario('ft_param');
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, ft.id, { nome: 'Truck', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Branco', aceiteRegulamento: true });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [ft.id]);
  });
  afterAll(fecharBancos);

  it('sem nada salvo, valem os padrões', async () => {
    expect(await parametrosFoodTruck(app, org.id)).toEqual(PARAMETROS_PADRAO);
    expect(await vagasDoDia(app, org.id, '2033-01-05')).toEqual({ salgado: 2, doce: 1, livre: 1 });
  });

  it('o administrador altera; o fornecedor não', async () => {
    const adm = await novoUsuario('param-adm');
    await adicionarParticipante(app, gestor, { email: adm.email, papeis: ['administrador'] });
    await salvarParametros(app, { organizacaoId: org.id, usuarioId: adm.id }, com({}), HOJE);
    await expect(salvarParametros(app, { organizacaoId: org.id, usuarioId: ft.id }, com({}), HOJE)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa valores fora das listas ou incoerentes', async () => {
    await expect(salvar({ visitasSemana: 99 })).rejects.toThrow('lista');
    await expect(salvar({ vagas: { salgado: NaN, doce: 1, livre: 1 } })).rejects.toThrow('lista');
    await expect(salvar({ vagas: { salgado: 0, doce: 0, livre: 0 } })).rejects.toThrow('pelo menos 1');
    await expect(salvar({ horaInicio: 20, horaFim: 19 })).rejects.toThrow('depois do início');
    await expect(salvar({ horaLimite: 18 })).rejects.toThrow('antes do início');
    await expect(salvar({ mesesBloqueio: [3, 1, 6] })).rejects.toThrow('diminuir');
    await expect(salvar({ visitasSemana: 5, visitasMes: 4 })).rejects.toThrow('menor');
  });

  it('vagas e limites passam a valer no agendamento; não reduz abaixo do que já está marcado', async () => {
    await salvar({ vagas: { salgado: 2, doce: 3, livre: 1 }, visitasSemana: 2, visitasMes: 3 });
    expect((await vagasDoDia(app, org.id, '2033-01-05')).doce).toBe(3);
    await agendar('2033-01-03');
    await agendar('2033-01-04');
    await expect(agendar('2033-01-05')).rejects.toThrow('2 visitas por semana');
    await agendar('2033-01-10');
    await expect(agendar('2033-01-20')).rejects.toThrow('3 visitas neste mês');
    await expect(salvar({ vagas: { salgado: 2, doce: 0, livre: 1 } })).rejects.toThrow('03/01/2033');
  });

  it('hora limite, meses e cancelamento valem na falta automática', async () => {
    await salvar({ horaLimite: 14, mesesBloqueio: [2, 4, 8], cancelaApartir: 1 });
    const { rows } = await comOrganizacao(app, org.id, (c) => c.query("SELECT id, to_char(data,'DD') AS d FROM servicos.agendamentos_food_truck WHERE agendado_por = $1 ORDER BY data", [ft.id]));
    await processarPrazos(app, org.id, brasilia(3, 13), async () => {});
    expect(await estado(rows[0].id)).toBe('agendada');
    await processarPrazos(app, org.id, brasilia(3, 14), async () => {});
    expect(await estado(rows[0].id)).toBe('falta');
    expect(await estado(rows[2].id)).toBe('cancelada');
    const f = await bancos.dono.query("SELECT to_char(bloqueado_ate,'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck WHERE usuario_id = $1", [ft.id]);
    expect(f.rows[0].ate).toBe('2033-03-03');
  });

  it('mudança de horário atualiza os eventos já publicados e falha não interrompe', async () => {
    const r = await salvar({ horaInicio: 19, horaFim: 23 });
    expect(r.horarioMudou).toBe(true);
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id) VALUES ($1,'2033-06-01','doce','T',$2,'ev1'),($1,'2033-06-08','doce','T',$2,'ev2')`, [org.id, ft.id]));
    const feitos: string[] = [];
    const res = await republicarVisitasFuturas(app, org.id, HOJE, async (p) => {
      if (p.eventoId === 'ev1') throw new Error('fora do ar');
      feitos.push(`${p.eventoId} ${p.publicacao.inicio}-${p.publicacao.fim}`);
      return p.eventoId!;
    });
    expect(feitos).toEqual(['ev2 19:00-23:00']);
    expect(res).toEqual({ atualizados: 1, falhas: 1 });
    const aud = await bancos.dono.query("SELECT count(*)::int AS n FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'food_truck.parametros_alterados'", [org.id]);
    expect(aud.rows[0].n).toBe(4); // inclui o salvamento feito pelo administrador no teste de permissão
  });

  it('o texto das faltas acompanha os parâmetros', () => {
    expect(textoRegraFaltas(PARAMETROS_PADRAO)).toContain('A partir da 2ª');
    expect(textoRegraFaltas(com({ cancelaApartir: 0 }))).toContain('são mantidas');
  });
});
