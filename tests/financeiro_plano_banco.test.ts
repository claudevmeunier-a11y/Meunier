import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { carregarPlanoDeContas, carregarReferencia, definirDestinoDaConta } from '../src/financeiro/servico.js';
import { DE_PARA, PLANO_CONTAS } from '../src/financeiro/plano.js';

const app = bancos.app;

describe('plano de contas no banco', () => {
  const ctx: Record<string, { organizacaoId: string; usuarioId: string }> = {};
  let outra: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    const org = await novaOrganizacao();
    const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos, validaDe: '2020-01-01' });
    for (const m of modulos) await definirModulo(bancos.plataforma, org.id, m, true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarPapel(app, admin, { codigo: 'lanca_pc', nome: 'Lança', permissoes: ['financeiro.ver', 'financeiro.lancar'] });
    await criarPapel(app, admin, { codigo: 've_pc', nome: 'Vê', permissoes: ['financeiro.ver'] });
    for (const papel of ['lanca_pc', 've_pc']) {
      const u = await novoUsuario(`pc-${papel}`);
      await adicionarParticipante(app, admin, { email: u.email, papeis: [papel] });
      ctx[papel] = { organizacaoId: org.id, usuarioId: u.id };
    }
    const vizinha = await novaOrganizacao();
    outra = { organizacaoId: vizinha.id, usuarioId: vizinha.admin.id };
  });
  afterAll(fecharBancos);

  it('antes da carga vale a estrutura do repositório', async () => {
    const r = await carregarReferencia(app, ctx.ve_pc!);
    expect(r.plano).toHaveLength(PLANO_CONTAS.length);
    expect(r.dePara).toHaveLength(DE_PARA.length);
  });

  it('a carga exige a permissão de lançamento e pode ser repetida', async () => {
    await expect(carregarPlanoDeContas(app, ctx.ve_pc!)).rejects.toBeInstanceOf(ErroAutorizacao);
    const primeira = await carregarPlanoDeContas(app, ctx.lanca_pc!);
    expect(primeira.contas).toBe(PLANO_CONTAS.length);
    expect(primeira.dePara).toBe(DE_PARA.length);
    await carregarPlanoDeContas(app, ctx.lanca_pc!); // idempotente
    const r = await carregarReferencia(app, ctx.ve_pc!);
    expect(r.dePara).toHaveLength(DE_PARA.length);
  });

  it('resolver uma pendência grava o destino para os meses seguintes', async () => {
    await expect(definirDestinoDaConta(app, ctx.ve_pc!, 'Conta nova da contabilidade', '3.1.31', 'CC14')).rejects.toBeInstanceOf(ErroAutorizacao);
    await definirDestinoDaConta(app, ctx.lanca_pc!, 'Conta nova da contabilidade', '3.1.31', 'CC14');
    const r = await carregarReferencia(app, ctx.ve_pc!);
    expect(r.dePara.find((l) => l.contaOrigem === 'Conta nova da contabilidade')?.codigoDestino).toBe('3.1.31');
  });

  it('uma organização não enxerga a referência da outra', async () => {
    const r = await carregarReferencia(app, outra);
    expect(r.dePara).toHaveLength(DE_PARA.length); // caiu no padrão do repositório, não no que a vizinha carregou
    expect(r.dePara.some((l) => l.contaOrigem === 'Conta nova da contabilidade')).toBe(false);
  });
});
