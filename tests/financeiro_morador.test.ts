import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { resumir, validarDemonstrativo } from '../src/financeiro/modelo.js';
import { listarDemonstrativosPublicados, publicarDemonstrativo, registrarDemonstrativo } from '../src/financeiro/servico.js';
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
