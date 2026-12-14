import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { CPF_TESTE, pedidoConfirmado } from './apoio_mudanca.js';
import { solicitarAutorizacaoMudanca, decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ITENS_FILA_PAINEL, ordenarFila, painelAdministrativo, situacaoPrazo, type ItemFila } from '../src/painel/administrativo.js';
import { compromissosDoDia } from '../src/painel/agenda_dia.js';
import { buscarAdministracao, padraoLike } from '../src/painel/busca.js';
import { dataCurta, dataPorExtenso, dataValida, hojeSaoPaulo, semanaDe } from '../src/painel/datas.js';
import { DEPARTAMENTOS, navegacaoPermitida } from '../src/painel/departamentos.js';
import { definirPrazo, listarPrazos } from '../src/painel/prazos.js';
import { somarDias } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

const item = (protocolo: string, criadaEm: string, prazo: string | null): ItemFila =>
  ({ id: protocolo, tipo: 'mudanca', titulo: 'x', protocolo, unidade: 'A-01', criadaEm, prazo });

describe('datas do painel', () => {
  it('usa o fuso de São Paulo e escreve por extenso', () => {
    expect(hojeSaoPaulo(new Date('2026-12-15T02:30:00Z'))).toBe('2026-12-14');
    expect(dataPorExtenso('2026-12-14')).toBe('Segunda-feira, 14 de dezembro de 2026');
    expect(dataCurta('2026-12-14')).toBe('14/12/2026');
  });
  it('monta a semana de domingo a sábado e rejeita datas inválidas', () => {
    expect(semanaDe('2026-12-14')).toEqual(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(dataValida('2026-02-30')).toBeNull();
    expect(dataValida('abc')).toBeNull();
    expect(dataValida('2026-12-01')).toBe('2026-12-01');
  });
});

describe('fila de atendimento: prazos e ordenação', () => {
  const hoje = '2026-12-14';
  it('classifica os prazos', () => {
    expect(situacaoPrazo('2026-12-10', hoje)).toBe('vencido');
    expect(situacaoPrazo(hoje, hoje)).toBe('hoje');
    expect(situacaoPrazo('2026-12-15', hoje)).toBe('amanha');
    expect(situacaoPrazo('2026-12-20', hoje)).toBe('futuro');
    expect(situacaoPrazo(null, hoje)).toBe('sem_prazo');
  });
  it('ordena vencidas, hoje, amanhã, futuras, sem prazo; empate pela mais antiga', () => {
    const r = ordenarFila([
      item('sem', '2026-12-01', null), item('fut', '2026-12-01', '2026-12-30'), item('amanha', '2026-12-01', '2026-12-15'),
      item('hoje', '2026-12-01', hoje), item('venc-nova', '2026-12-05', '2026-12-10'), item('venc-antiga', '2026-12-02', '2026-12-10'),
    ], hoje);
    expect(r.map((i) => i.protocolo)).toEqual(['venc-antiga', 'venc-nova', 'hoje', 'amanha', 'fut', 'sem']);
  });
});

describe('navegação do departamento', () => {
  it('mostra só os itens permitidos e nenhum item sem tela', () => {
    const itens = navegacaoPermitida(DEPARTAMENTOS.administracao!, new Set(['servicos.decidir']));
    expect(itens.map((i) => i.id)).toEqual(['visao_geral', 'solicitacoes']);
    expect(DEPARTAMENTOS.administracao!.navegacao.every((i) => i.href.startsWith('/'))).toBe(true);
  });
  it('escapa curingas na busca', () => {
    expect(padraoLike('10%_a')).toBe('%10\\%\\_a%');
  });
});

describe('painel administrativo (banco)', () => {
  it('conta novas, em análise e concluídas hoje, com isolamento e permissão no servidor', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    await solicitarAutorizacaoMudanca(bancos.app, org.id, { nome: 'Pessoa Nova', email: 'nova@teste.invalid', unidade: 'Q1-L1', dataPrevista: '2027-01-10', cpf: CPF_TESTE, condicao: 'inquilino' }, async () => {});
    await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Analise', email: 'analise@teste.invalid', unidade: 'Q1-L2', dataPrevista: '2027-01-11' });
    const p3 = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Recusa', email: 'recusa@teste.invalid', unidade: 'Q1-L3', dataPrevista: '2027-01-12' });
    const id3 = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [p3])).rows[0].id;
    await decidirAutorizacaoMudanca(bancos.app, ctx, id3, 'recusada', 'Teste de recusa');

    const painel = await painelAdministrativo(bancos.app, ctx, hoje);
    expect(painel.indicadores).toEqual({ novas: 1, emAnalise: 1, prazoVencido: null, concluidasHoje: 1 });
    expect(painel.fila).toHaveLength(2);
    expect(painel.fila.length).toBeLessThanOrEqual(ITENS_FILA_PAINEL);
    expect(painel.fila.every((i) => i.prazo === null)).toBe(true);

    const busca = await buscarAdministracao(bancos.app, ctx, p3.slice(0, 6));
    expect(busca.some((r) => r.grupo === 'Protocolos' && r.titulo === p3)).toBe(true);

    // Outra organização não vê nada desta.
    const outra = await orgComModulos();
    const vazio = await painelAdministrativo(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, hoje);
    expect(vazio.totalAbertas).toBe(0);
    expect(await buscarAdministracao(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, p3)).toEqual([]);

    // Conta sem servicos.decidir é barrada no servidor e não recebe protocolos na busca.
    const morador = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: morador.email, papeis: ['morador'] });
    const ctxMorador = { organizacaoId: org.id, usuarioId: morador.id };
    await expect(painelAdministrativo(bancos.app, ctxMorador, hoje)).rejects.toThrow();
    expect((await buscarAdministracao(bancos.app, ctxMorador, p3)).length).toBe(0);
  });

  it('lista os compromissos do dia da agenda única', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    await bancos.dono.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, criado_por) VALUES ($1, 'Festa de Natal', 'festa_natal', '2026-12-20', $2)`,
      [org.id, org.admin.id],
    );
    expect(await compromissosDoDia(bancos.app, ctx, '2026-12-20')).toEqual([{ horario: null, titulo: 'Festa de Natal', categoria: 'Associação', local: null }]);
    expect(await compromissosDoDia(bancos.app, ctx, '2026-12-21')).toEqual([]);
  });

  it('aplica o prazo cadastrado pelo gestor, registra auditoria e barra quem não pode configurar', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Prazo', email: 'prazo@teste.invalid', unidade: 'Q2-L1', dataPrevista: '2027-01-10' });
    await expect(definirPrazo(bancos.app, ctx, 'mudanca', 0)).rejects.toThrow('1 a 180');
    await expect(definirPrazo(bancos.app, ctx, 'outro', 5)).rejects.toThrow('inválido');
    await definirPrazo(bancos.app, ctx, 'mudanca', 3);
    expect(await listarPrazos(bancos.app, ctx)).toEqual({ mudanca: 3, saida: null });
    const painel = await painelAdministrativo(bancos.app, ctx, hoje);
    expect(painel.fila[0]!.prazo).toBe(somarDias(hoje, 3));
    expect(painel.indicadores.prazoVencido).toBe(0);
    // Quatro dias depois, o prazo já venceu.
    expect((await painelAdministrativo(bancos.app, ctx, somarDias(hoje, 4))).indicadores.prazoVencido).toBe(1);
    const aud = await bancos.dono.query(`SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'prazo_solicitacao_definido'`, [org.id]);
    expect(aud.rows[0].dados).toEqual({ tipo: 'mudanca', anterior: null, novo: 3 });
    await definirPrazo(bancos.app, ctx, 'mudanca', null);
    expect((await painelAdministrativo(bancos.app, ctx, hoje)).indicadores.prazoVencido).toBeNull();
    expect(prot).toBeTruthy();
    // Outra organização não vê o prazo; conta sem sistema.configurar não altera.
    const outra = await orgComModulos();
    await definirPrazo(bancos.app, ctx, 'saida', 2);
    expect(await listarPrazos(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id })).toEqual({ mudanca: null, saida: null });
    const morador = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: morador.email, papeis: ['morador'] });
    await expect(definirPrazo(bancos.app, { organizacaoId: org.id, usuarioId: morador.id }, 'saida', 9)).rejects.toThrow('sistema.configurar');
  });
});
