import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import {
  carregarPlanoContabil,
  demonstracoes,
  instalarPlanoContabil,
  movimento,
  registrarLancamento,
} from '../src/contabilidade/servico.js';
import { ErroContabil, type Lancamento } from '../src/contabilidade/modelo.js';
import { PLANO_CONTABIL } from '../src/contabilidade/plano-contabil.js';

const app = bancos.app;

const lancamento = (partidas: Lancamento['partidas'], competencia = '2026-10'): Lancamento => ({
  competencia,
  data: `${competencia}-31`,
  historico: 'Teste de escrituração',
  origem: 'manual',
  partidas,
});

describe('contabilidade no banco', () => {
  const ctx: Record<string, { organizacaoId: string; usuarioId: string }> = {};
  let outra: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    const org = await novaOrganizacao();
    const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos, validaDe: '2020-01-01' });
    for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarPapel(app, admin, { codigo: 'tesoureiro', nome: 'Tesoureiro', permissoes: ['contabilidade.ver', 'contabilidade.lancar'] });
    await criarPapel(app, admin, { codigo: 'conselho', nome: 'Conselho', permissoes: ['contabilidade.ver'] });
    await criarPapel(app, admin, { codigo: 'outro_setor', nome: 'Outro setor', permissoes: ['financeiro.ver'] });
    for (const papel of ['tesoureiro', 'conselho', 'outro_setor']) {
      const u = await novoUsuario(`ctb-${papel}`);
      await adicionarParticipante(app, admin, { email: u.email, papeis: [papel] });
      ctx[papel] = { organizacaoId: org.id, usuarioId: u.id };
    }
    const vizinha = await novaOrganizacao();
    outra = { organizacaoId: vizinha.id, usuarioId: vizinha.admin.id };
    await instalarPlanoContabil(app, ctx.tesoureiro!);
  });
  afterAll(fecharBancos);

  it('quem não é da tesouraria não enxerga nada', async () => {
    await expect(carregarPlanoContabil(app, ctx.outro_setor!)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(demonstracoes(app, ctx.outro_setor!, '2026-10')).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(movimento(app, ctx.outro_setor!, '2026-10')).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('ver não dá direito de lançar', async () => {
    await expect(
      registrarLancamento(app, ctx.conselho!, lancamento([
        { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 5000 },
        { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 5000 },
      ])),
    ).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('a permissão de encerrar não convive com a de lançar', async () => {
    const admin = { organizacaoId: ctx.tesoureiro!.organizacaoId, usuarioId: ctx.tesoureiro!.usuarioId };
    await expect(
      criarPapel(app, { ...admin, usuarioId: admin.usuarioId }, {
        codigo: 'faz_tudo',
        nome: 'Faz tudo',
        permissoes: ['contabilidade.lancar', 'contabilidade.fechar'],
      }),
    ).rejects.toThrow();
  });

  it('instala o plano e o lê do banco', async () => {
    const plano = await carregarPlanoContabil(app, ctx.conselho!);
    expect(plano).toHaveLength(PLANO_CONTABIL.length);
    expect(plano.find((c) => c.codigo === '1.2.2.09')?.aceitaLancamento).toBe(true);
    expect(plano.find((c) => c.codigo === '5.1')?.aceitaLancamento).toBe(false);
  });

  it('grava um lançamento que fecha e recusa o que não fecha', async () => {
    await registrarLancamento(app, ctx.tesoureiro!, lancamento([
      { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 30000, centroCusto: 'CC14' },
      { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 30000 },
    ]));
    await expect(
      registrarLancamento(app, ctx.tesoureiro!, lancamento([
        { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 100 },
        { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 90 },
      ])),
    ).rejects.toBeInstanceOf(ErroContabil);
    const m = await movimento(app, ctx.conselho!, '2026-10');
    expect(m.find((x) => x.conta === '5.4.1.01')?.debitos).toBe(30000);
    expect(m.find((x) => x.conta === '1.1.1.02')?.creditos).toBe(30000);
  });

  it('o balanço fecha depois de receita e despesa', async () => {
    await registrarLancamento(app, ctx.tesoureiro!, lancamento([
      { conta: '1.1.1.02', tipo: 'debito', valorCentavos: 80000 },
      { conta: '4.1.1.01', tipo: 'credito', valorCentavos: 80000 },
    ]));
    const d = await demonstracoes(app, ctx.conselho!, '2026-10');
    expect(d.resultado.receitasSemRestricao).toBe(80000);
    expect(d.resultado.superavit).toBe(50000);
    expect(d.balanco.totalAtivo).toBe(50000);
    expect(d.balanco.fecha).toBe(true);
  });

  it('nem o administrador padrão enxerga a contabilidade sem o papel da tesouraria', async () => {
    await expect(carregarPlanoContabil(app, outra)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('uma organização não enxerga a contabilidade da outra', async () => {
    const admin = { organizacaoId: outra.organizacaoId, usuarioId: outra.usuarioId };
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.organizacaoId, tipo: 'especial', modulos: ['financeiro'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.organizacaoId, 'financeiro', true);
    await criarPapel(app, admin, { codigo: 'tesoureiro_vizinho', nome: 'Tesoureiro', permissoes: ['contabilidade.ver'] });
    const u = await novoUsuario('ctb-vizinho');
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['tesoureiro_vizinho'] });
    const vizinho = { organizacaoId: outra.organizacaoId, usuarioId: u.id };
    // A vizinha não instalou o plano: cai no padrão do repositório e não vê lançamento algum.
    expect(await carregarPlanoContabil(app, vizinho)).toHaveLength(PLANO_CONTABIL.length);
    expect(await movimento(app, vizinho, '2026-10')).toEqual([]);
  });
});
