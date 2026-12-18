import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { salvarFicha, lerFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { decidirCadastro, bloqueioPorCadastro, type Aviso } from '../src/servicos/food_truck_aprovacao.js';

const app = bancos.app;
const base = { nome: 'Truck Análise', tipoComida: 'salgado', descricao: 'Lanches', whatsapp: '17999990000', responsavelNome: 'Pessoa Sintética', cpf: '52998224725', endereco: 'Rua Sintética, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Marca', modeloVeiculo: 'Modelo', corVeiculo: 'Branco', aceiteRegulamento: true };

describe('Food Truck: aprovação do cadastro', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let ft: { id: string; email: string };
  const avisos: Aviso[] = [];
  const enviar = async (a: Aviso) => { avisos.push(a); };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const g = await novoUsuario('gestor-aprov');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: g.email, papeis: ['administrador'] });
    gestor = { organizacaoId: org.id, usuarioId: g.id };
    const m = await novoUsuario('morador-aprov');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    ft = await novoUsuario('ft-aprov');
    await salvarFicha(app, org.id, ft.id, base);
  });
  afterAll(fecharBancos);

  it('cadastro novo fica em análise e não agenda', async () => {
    expect((await lerFicha(app, org.id, ft.id))!.situacaoCadastro).toBe('em_analise');
    await expect(agendarFoodTruck(app, org.id, { data: '2036-02-05', categoria: 'salgado', nome: 'Truck Análise', agendadoPor: ft.id })).rejects.toThrow('em análise');
  });

  it('aprovar exige cadastro completo; correção exige motivo; só quem gerencia decide', async () => {
    await expect(decidirCadastro(app, gestor, { usuarioId: ft.id, decisao: 'aprovar' }, enviar)).rejects.toThrow('incompleto');
    await expect(decidirCadastro(app, gestor, { usuarioId: ft.id, decisao: 'correcao', motivo: 'curto' }, enviar)).rejects.toThrow('corrigido');
    await expect(decidirCadastro(app, morador, { usuarioId: ft.id, decisao: 'correcao', motivo: 'Envie o documento do responsável.' }, enviar)).rejects.toThrow();
  });

  it('correção bloqueia, volta para análise quando o fornecedor salva, e aprovação libera o agendamento', async () => {
    await decidirCadastro(app, gestor, { usuarioId: ft.id, decisao: 'correcao', motivo: 'Envie o documento do responsável.' }, enviar);
    const f = await lerFicha(app, org.id, ft.id);
    expect(f).toMatchObject({ situacaoCadastro: 'correcao', motivoCorrecao: 'Envie o documento do responsável.' });
    expect(avisos.at(-1)).toMatchObject({ para: ft.email, assunto: 'Correção no cadastro do Food Truck' });
    expect(bloqueioPorCadastro('correcao')).toContain('correções');
    // Fornecedor corrige (envia documento): volta para análise.
    await salvarFicha(app, org.id, ft.id, base, { nome: 'doc.pdf', dados: Buffer.from('%PDF-1.4\n%sintético\n') });
    expect((await lerFicha(app, org.id, ft.id))!.situacaoCadastro).toBe('em_analise');
    await decidirCadastro(app, gestor, { usuarioId: ft.id, decisao: 'aprovar' }, enviar);
    expect((await lerFicha(app, org.id, ft.id))!.situacaoCadastro).toBe('aprovado');
    expect(avisos.at(-1)!.assunto).toBe('Cadastro do Food Truck aprovado');
    await expect(agendarFoodTruck(app, org.id, { data: '2036-02-05', categoria: 'salgado', nome: 'Truck Análise', agendadoPor: ft.id })).resolves.toBeTruthy();
    // Aprovado que edita o cadastro continua aprovado.
    await salvarFicha(app, org.id, ft.id, { ...base, descricao: 'Lanches e porções' });
    expect((await lerFicha(app, org.id, ft.id))!.situacaoCadastro).toBe('aprovado');
    const trilha = await bancos.dono.query("SELECT acao FROM auditoria.eventos WHERE organizacao_id = $1 AND acao LIKE 'ficha_food_truck_%' ORDER BY criado_em", [org.id]);
    expect(trilha.rows.map((r) => r.acao)).toEqual(expect.arrayContaining(['ficha_food_truck_correcao_solicitada', 'ficha_food_truck_aprovada']));
  });
});
