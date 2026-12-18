import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { lerFotoPerfil, removerFotoPerfil, salvarFotoPerfil, urlFotoPerfil } from '../src/identidade/foto_perfil.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('imagem sintetica')]);

afterAll(fecharBancos);

describe('foto do perfil', () => {
  it('salva, lê e remove a foto da própria conta', async () => {
    const org = await novaOrganizacao();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    await expect(salvarFotoPerfil(bancos.app, ctx, Buffer.from('não é imagem'))).rejects.toThrow(/JPEG, PNG ou WebP/);
    await salvarFotoPerfil(bancos.app, ctx, PNG);
    const f = await lerFotoPerfil(bancos.app, org.admin.id);
    expect(f?.tipo).toBe('image/png');
    expect(f?.dados.equals(PNG)).toBe(true);
    await removerFotoPerfil(bancos.app, ctx);
    expect(await lerFotoPerfil(bancos.app, org.admin.id)).toBeNull();
    const a = await bancos.dono.query("SELECT count(*)::int AS n FROM auditoria.eventos WHERE usuario_id = $1 AND acao LIKE 'foto_perfil_%'", [org.admin.id]);
    expect(a.rows[0].n).toBe(2);
  });

  it('o cabeçalho recebe a foto só quando a conta tem foto', async () => {
    const org = await novaOrganizacao();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    expect(await urlFotoPerfil(bancos.app, org.admin.id)).toBeNull();
    await salvarFotoPerfil(bancos.app, ctx, PNG);
    expect(await urlFotoPerfil(bancos.app, org.admin.id)).toMatch(/^\/meu-perfil\/foto\?v=\d+$/);
  });

  it('o papel de plataforma não lê a foto', async () => {
    await expect(bancos.plataforma.query('SELECT foto_perfil FROM identidade.usuarios LIMIT 1')).rejects.toThrow(/permission denied/);
  });
});
