import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { matrizDeControle, salvarMatrizDeControle, PERFIL_GESTOR } from '../src/identidade/controle_perfis.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

async function novaOrgLicenciada() {
  const org = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico', 'portal_morador'], validaDe: '2020-01-01' });
  for (const m of ['cadastro_basico', 'portal_morador']) await definirModulo(bancos.plataforma, org.id, m, true);
  return org;
}

const app = bancos.app;

afterAll(fecharBancos);

describe('painel de controle por perfil', () => {
  it('só quem tem sistema.configurar lê a matriz', async () => {
    const org = await novaOrgLicenciada();
    const comum = await novoUsuario('controle_comum');
    await expect(matrizDeControle(app, { organizacaoId: org.id, usuarioId: comum.id })).rejects.toBeInstanceOf(ErroAutorizacao);
    const m = await matrizDeControle(app, { organizacaoId: org.id, usuarioId: org.admin.id });
    expect(m.perfis.map((p) => p.codigo)).toContain(PERFIL_GESTOR);
    expect(m.linhas.some((l) => l.funcionalidade === 'portal.food_truck')).toBe(true);
  });

  it('liga e desliga a permissão de um perfil, e recusa alterar o gestor', async () => {
    const org = await novaOrgLicenciada();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const base = (await matrizDeControle(app, ctx)).linhas
      .flatMap((l) => l.perfis.map((perfil) => ({ perfil, permissao: l.permissao })));
    const comFoodTruck = [...base, { perfil: 'diretoria', permissao: 'food_truck.agendar' }];
    expect(await salvarMatrizDeControle(app, ctx, comFoodTruck)).toBe(1);
    const ligado = (await matrizDeControle(app, ctx)).linhas.find((l) => l.funcionalidade === 'portal.food_truck')!;
    expect(ligado.perfis).toContain('diretoria');

    expect(await salvarMatrizDeControle(app, ctx, base)).toBe(1);
    const desligado = (await matrizDeControle(app, ctx)).linhas.find((l) => l.funcionalidade === 'portal.food_truck')!;
    expect(desligado.perfis).not.toContain('diretoria');

    // Entrada do gestor é ignorada: não muda nada e não derruba a gravação.
    expect(await salvarMatrizDeControle(app, ctx, [...base, { perfil: PERFIL_GESTOR, permissao: 'food_truck.agendar' }])).toBe(0);
    await expect(salvarMatrizDeControle(app, ctx, [{ perfil: 'inexistente', permissao: 'food_truck.agendar' }])).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('não mexe em permissões que não aparecem na matriz', async () => {
    const org = await novaOrgLicenciada();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const fora = async () => (await bancos.dono.query(
      `SELECT count(*)::int AS n FROM identidade.papel_permissoes WHERE organizacao_id = $1 AND permissao = 'financeiro.lancar'`,
      [org.id],
    )).rows[0].n as number;
    const antes = await fora();
    const base = (await matrizDeControle(app, ctx)).linhas
      .flatMap((l) => l.perfis.map((perfil) => ({ perfil, permissao: l.permissao })))
      .filter((x) => x.perfil !== 'administrador');
    await salvarMatrizDeControle(app, ctx, base);
    expect(await fora()).toBe(antes);
  });
});
