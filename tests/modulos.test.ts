import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { alterarStatusOrganizacao, criarLicenca, definirModulo, moduloAtivo } from '../src/plataforma/servico.js';

const ESSENCIAL = [
  'site_publico', 'portal_morador', 'cadastro_basico', 'comunicados',
  'agenda', 'biblioteca_basica', 'notificacoes',
];

async function ativo(orgId: string, modulo: string): Promise<boolean> {
  return comOrganizacao(bancos.app, orgId, (c) => moduloAtivo(c, orgId, modulo));
}

describe('catálogo, licenças e habilitação de módulos', () => {
  let A: Awaited<ReturnType<typeof novaOrganizacao>>;

  beforeAll(async () => {
    A = await novaOrganizacao();
  });
  afterAll(fecharBancos);

  it('sem licença, nenhum módulo fica ativo, mesmo habilitado', async () => {
    await definirModulo(bancos.plataforma, A.id, 'portal_morador', true);
    expect(await ativo(A.id, 'portal_morador')).toBe(false);
  });

  it('plano Essencial libera seus módulos após habilitação', async () => {
    await criarLicenca(bancos.plataforma, { organizacaoId: A.id, tipo: 'plano', plano: 'essencial', validaDe: '2020-01-01' });
    for (const m of ESSENCIAL) await definirModulo(bancos.plataforma, A.id, m, true);
    expect(await ativo(A.id, 'portal_morador')).toBe(true);
  });

  it('módulo fora do plano não fica ativo, mesmo habilitado', async () => {
    await definirModulo(bancos.plataforma, A.id, 'reservas', true);
    expect(await ativo(A.id, 'reservas')).toBe(false);
  });

  it('dependência: reservas exige portal_morador ativo', async () => {
    await criarLicenca(bancos.plataforma, { organizacaoId: A.id, tipo: 'plano', plano: 'gestao', validaDe: '2020-01-01' });
    expect(await ativo(A.id, 'reservas')).toBe(true);

    await definirModulo(bancos.plataforma, A.id, 'portal_morador', false);
    expect(await ativo(A.id, 'reservas')).toBe(false);
  });

  it('desabilitar um módulo preserva a configuração (sem apagar dados)', async () => {
    const r = await bancos.dono.query(
      'SELECT habilitado FROM plataforma.modulos_organizacao WHERE organizacao_id = $1 AND modulo = $2',
      [A.id, 'portal_morador'],
    );
    expect(r.rowCount).toBe(1);
    expect(r.rows[0].habilitado).toBe(false);
  });

  it('licença expirada desliga o módulo', async () => {
    const C = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: C.id, tipo: 'plano', plano: 'essencial', validaDe: '2020-01-01', validaAte: '2020-12-31' });
    await definirModulo(bancos.plataforma, C.id, 'agenda', true);
    expect(await ativo(C.id, 'agenda')).toBe(false);
  });

  it('licença de uma organização não ativa módulo em outra', async () => {
    const D = await novaOrganizacao();
    await definirModulo(bancos.plataforma, D.id, 'agenda', true);
    expect(await ativo(D.id, 'agenda')).toBe(false);
    expect(await ativo(A.id, 'agenda')).toBe(true);
  });

  it('organização suspensa desliga todos os módulos', async () => {
    const E = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: E.id, tipo: 'plano', plano: 'essencial', validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, E.id, 'agenda', true);
    expect(await ativo(E.id, 'agenda')).toBe(true);
    await alterarStatusOrganizacao(bancos.plataforma, E.id, 'suspensa');
    expect(await ativo(E.id, 'agenda')).toBe(false);
  });
});
