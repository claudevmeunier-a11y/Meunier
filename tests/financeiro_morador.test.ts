import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { resumir, validarDemonstrativo } from '../src/financeiro/modelo.js';
import { listarDemonstrativosPublicados, publicarDemonstrativo, registrarDemonstrativo } from '../src/financeiro/servico.js';
import { linhasDoPdf } from '../src/financeiro/extracao.js';
import { interpretarDemonstrativo } from '../src/financeiro/importacao.js';
import { gerarPdfTexto } from '../src/servicos/pdf.js';
import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO, navegacaoPermitida } from '../src/painel/departamentos.js';
import { atalhosDaConta } from '../src/site/atalhos_portal.js';

const app = bancos.app;
// Valores sintéticos: 1.000,00 + 300,30 − 200,10 = 1.100,20 (com transferência interna de 50,00 entre as contas).
const exemplo = () => ({
  contas: [
    { nome: 'Conta corrente', anterior: 600, creditos: 300.3, debitos: 250.1, atual: 650.2 },
    { nome: 'Fundo de Reserva', anterior: 400, creditos: 50, debitos: 0, atual: 450 },
  ],
  receitas: [{ nome: 'Taxa', valor: 310.3 }, { nome: 'Desconto', valor: -10 }],
  despesas: [{ nome: 'Pessoal', itens: [{ nome: 'Salários', valor: 150.1 }] }, { nome: 'Consumo', itens: [{ nome: 'Água', valor: 50 }] }],
});

describe('demonstrativo financeiro (modelo)', () => {
  it('resume na mesma conta do boleto; transferência entre contas não vira receita', () => {
    expect(resumir(exemplo())).toEqual({ anterior: 1000, receitas: 300.3, despesas: 200.1, resultado: 100.2, atual: 1100.2 });
  });
  it('recusa conta ou total que não fecha e dados incompletos', () => {
    const conta = exemplo(); conta.contas[0]!.atual = 651;
    expect(() => validarDemonstrativo(conta)).toThrow(ErroValidacao);
    const total = exemplo(); total.despesas[1]!.itens[0]!.valor = 51;
    expect(() => validarDemonstrativo(total)).toThrow(/não fecha/);
    expect(() => validarDemonstrativo({ ...exemplo(), receitas: [] })).toThrow(ErroValidacao);
    expect(() => validarDemonstrativo(null)).toThrow(ErroValidacao);
  });
  it('descarta campos não previstos', () => {
    const e = exemplo() as Record<string, unknown>; e.fornecedores = ['X'];
    expect(validarDemonstrativo(e)).not.toHaveProperty('fornecedores');
  });
});

describe('demonstrativo financeiro (acesso)', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const ctx: Record<string, { organizacaoId: string; usuarioId: string }> = {};
  beforeAll(async () => {
    org = await novaOrganizacao();
    const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos, validaDe: '2020-01-01' });
    for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarPapel(app, admin, { codigo: 'lanca', nome: 'Lança', permissoes: ['financeiro.lancar'] });
    await criarPapel(app, admin, { codigo: 'publica', nome: 'Publica', permissoes: ['financeiro.aprovar_fechamento'] });
    for (const papel of ['lanca', 'publica', 'morador']) {
      const u = await novoUsuario(`fin-${papel}`);
      await adicionarParticipante(app, admin, { email: u.email, papeis: [papel] });
      ctx[papel] = { organizacaoId: org.id, usuarioId: u.id };
    }
  });
  afterAll(fecharBancos);

  it('morador só vê o mês depois de publicado; quem lança não publica', async () => {
    await registrarDemonstrativo(app, ctx.lanca!, '2030-02', exemplo());
    expect(await listarDemonstrativosPublicados(app, ctx.morador!)).toEqual([]);
    await expect(publicarDemonstrativo(app, ctx.lanca!, '2030-02')).rejects.toBeInstanceOf(ErroAutorizacao);
    await publicarDemonstrativo(app, ctx.publica!, '2030-02');
    await registrarDemonstrativo(app, ctx.lanca!, '2030-01', exemplo());
    await publicarDemonstrativo(app, ctx.publica!, '2030-01');
    const vistos = await listarDemonstrativosPublicados(app, ctx.morador!);
    expect(vistos.map((d) => d.competencia)).toEqual(['2030-01', '2030-02']);
    expect(vistos[0]).toMatchObject(exemplo());
  });
  it('mês publicado não é sobrescrito nem publicado de novo', async () => {
    await expect(registrarDemonstrativo(app, ctx.lanca!, '2030-02', exemplo())).rejects.toBeInstanceOf(ErroValidacao);
    await expect(publicarDemonstrativo(app, ctx.publica!, '2030-02')).rejects.toBeInstanceOf(ErroValidacao);
  });
  it('morador não registra, e quem não tem o portal não lê', async () => {
    await expect(registrarDemonstrativo(app, ctx.morador!, '2030-03', exemplo())).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(listarDemonstrativosPublicados(app, ctx.lanca!)).rejects.toBeInstanceOf(ErroAutorizacao);
  });
  it('outra organização não vê os dados', async () => {
    const outra = await novaOrganizacao();
    const r = await app.query('SELECT count(*)::int AS n FROM servicos.demonstrativos_financeiros');
    expect(r.rows[0].n).toBe(0); // sem contexto, nada é visível
    await expect(listarDemonstrativosPublicados(app, { organizacaoId: outra.id, usuarioId: ctx.morador!.usuarioId })).rejects.toBeInstanceOf(ErroAutorizacao);
  });
  it('o botão Financeiro aparece só para quem tem o portal do morador', async () => {
    const tem = async (p: string[]) => (await atalhosDaConta(app, new Set(p))).some((a) => a.href === '/portal/financeiro');
    expect(await tem(['portal.acessar'])).toBe(true);
    expect(await tem(['food_truck.agendar'])).toBe(false);
  });
});

describe('leitura do demonstrativo em PDF', () => {
  // PDF sintético no formato da administradora (texto em colunas, separadas por dois espaços).
  const pdf = (linhas: string[]) => gerarPdfTexto(linhas);
  const modelo = [
    'Demonstrativo de Contas',
    'Período: 01/03/2030 a 31/03/2030',
    'Condomínio: 0043 - ASSOCIACAO EXEMPLO',
    'Resumo Financeiro Contábil   Saldo anterior   Créditos   Débitos   Saldo atual',
    'ORDINÁRIA - Cta Corrente Cond   600,00   300,30   250,10   650,20',
    'Aplic Brad (FIC) Fundo RESERVA   400,00   50,00   0,00   450,00',
    'TOTAL   1.000,00   350,30   250,10   1.100,20',
    'Demonstrativo Geral de Receitas e Despesas',
    'Receitas',
    'REC TX COND DO PERIODO   310,30',
    '(-) Desconto de Pontualidade   -10,00',
    'Total:   300,30',
    'Despesas',
    'PESSOAL',
    'Salários Func   100,10',
    'Rescisões de Contrato/TRCT   30,00',
    'Pensão Alimenticia   20,00',
    '150,10',
    'CONSUMOS e TAXAS',
    'Agua e Esgoto   50,00',
    '50,00',
    'Total:   200,10',
    'Resumo',
    'Saldo Anterior   1.000,00',
  ];

  it('lê o período, as contas e os totais, com os nomes do morador', async () => {
    const { competencia, dados } = interpretarDemonstrativo(await linhasDoPdf(pdf(modelo)));
    expect(competencia).toBe('2030-03');
    expect(dados.contas).toEqual([
      { nome: 'Conta corrente', anterior: 600, creditos: 300.3, debitos: 250.1, atual: 650.2 },
      { nome: 'Aplicação financeira 1', anterior: 400, creditos: 50, debitos: 0, atual: 450 },
    ]);
    expect(dados.receitas).toEqual([{ nome: 'Taxa associativa do mês', valor: 310.3 }, { nome: 'Desconto de pontualidade', valor: -10 }]);
    expect(dados.despesas.map((g) => g.nome)).toEqual(['Pessoal', 'Consumo e taxas']);
    expect(resumir(dados)).toMatchObject({ receitas: 300.3, despesas: 200.1, resultado: 100.2, atual: 1100.2 });
  });

  it('soma numa linha só o que poderia identificar um funcionário', async () => {
    const { dados } = interpretarDemonstrativo(await linhasDoPdf(pdf(modelo)));
    expect(dados.despesas[0]!.itens).toEqual([{ nome: 'Salários', valor: 100.1 }, { nome: 'Rescisões e outros de pessoal', valor: 50 }]);
  });

  it('recusa PDF que não é o demonstrativo mensal e mês que não fecha', async () => {
    await expect(linhasDoPdf(pdf(['Carta de transferência'])).then(interpretarDemonstrativo)).rejects.toThrow(/período/);
    const errado = modelo.map((l) => (l.startsWith('Agua') ? 'Agua e Esgoto   60,00' : l));
    await expect(linhasDoPdf(pdf(errado)).then(interpretarDemonstrativo)).rejects.toThrow(/não fecha/);
  });
});

describe('tela do financeiro na administração', () => {
  const itens = (p: string[]) => navegacaoPermitida(DEPARTAMENTOS.administracao!, new Set(p)).map((i) => i.href);
  it('aparece no menu da administração só com financeiro.ver', () => {
    expect(itens(['financeiro.ver'])).toContain('/admin/financeiro');
    expect(itens(['agenda.ver'])).not.toContain('/admin/financeiro');
    // Menu lateral da administração: só Agenda e Food Truck (pedido do gestor). A tela segue existindo, protegida por permissão.
    expect(MENU_ADMINISTRATIVO_LIBERADO).not.toContain('financeiro');
  });
});
