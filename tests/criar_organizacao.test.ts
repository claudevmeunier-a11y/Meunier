import { afterAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, SENHA } from './apoio';
import { criarUsuario } from '../src/identidade/servico';
import { criarOrganizacao } from '../src/plataforma/servico';
import { adicionarSegundoAdministrador, configurarOrganizacaoInicial, MODULOS_INICIAIS, SLUG_GOLDEN_PARK } from '../scripts/criar_organizacao';

afterAll(fecharBancos);

describe('configuração inicial da organização Golden Park', () => {
  it('cria organização, administrador, licença e módulos ativos (dados sintéticos)', async () => {
    const email = `admin-${curto()}@teste.invalid`;
    const orgId = await configurarOrganizacaoInicial(bancos.dono, {
      adminEmail: email,
      adminNome: 'Administrador de teste',
      adminSenha: SENHA,
    });

    const org = (await bancos.dono.query('SELECT slug, nome FROM plataforma.organizacoes WHERE id = $1', [orgId])).rows[0];
    expect(org.slug).toBe(SLUG_GOLDEN_PARK);

    const modulos = (
      await bancos.dono.query(
        'SELECT modulo FROM plataforma.modulos_organizacao WHERE organizacao_id = $1 AND habilitado',
        [orgId],
      )
    ).rows.map((r) => r.modulo);
    expect(modulos.sort()).toEqual([...MODULOS_INICIAIS].sort());

    const papel = (
      await bancos.dono.query(
        `SELECT 1 FROM identidade.participacao_papeis pp
           JOIN identidade.papeis p ON p.id = pp.papel_id
          WHERE pp.organizacao_id = $1 AND p.codigo = 'administrador'`,
        [orgId],
      )
    ).rowCount;
    expect(papel).toBeGreaterThan(0);
  });

  it('recusa senha curta e não cria organização', async () => {
    const slugAntes = (await bancos.dono.query('SELECT count(*)::int AS n FROM plataforma.organizacoes WHERE slug = $1', [SLUG_GOLDEN_PARK])).rows[0].n;
    await expect(
      configurarOrganizacaoInicial(bancos.dono, { adminEmail: `curta-${curto()}@teste.invalid`, adminNome: 'X', adminSenha: 'curta' }),
    ).rejects.toThrow();
    const slugDepois = (await bancos.dono.query('SELECT count(*)::int AS n FROM plataforma.organizacoes WHERE slug = $1', [SLUG_GOLDEN_PARK])).rows[0].n;
    expect(slugDepois).toBe(slugAntes);
  });
});

describe('segundo administrador', () => {
  it('adiciona outro administrador à mesma organização (dados sintéticos)', async () => {
    const adminEmail = `primeiro-${curto()}@teste.invalid`;
    await criarUsuario(bancos.dono, { email: adminEmail, nome: 'Primeiro', senha: SENHA });
    const orgId = await criarOrganizacao(bancos.dono, {
      slug: `teste-${curto()}`,
      nome: 'Organização de teste',
      administradorEmail: adminEmail,
    });
    await adicionarSegundoAdministrador(bancos.dono, {
      orgId,
      email: `segundo-${curto()}@teste.invalid`,
      nome: 'Segundo',
      senha: SENHA,
    });
    const n = (
      await bancos.dono.query(
        `SELECT count(*)::int AS n FROM identidade.participacao_papeis pp
           JOIN identidade.papeis p ON p.id = pp.papel_id
          WHERE pp.organizacao_id = $1 AND p.codigo = 'administrador'`,
        [orgId],
      )
    ).rows[0].n;
    expect(n).toBe(2);
  });
});
