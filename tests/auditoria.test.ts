import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario, SENHA } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { registrar } from '../src/auditoria/registro.js';
import { entrar } from '../src/identidade/servico.js';

describe('auditoria', () => {
  let A: Awaited<ReturnType<typeof novaOrganizacao>>;
  let B: Awaited<ReturnType<typeof novaOrganizacao>>;

  beforeAll(async () => {
    A = await novaOrganizacao();
    B = await novaOrganizacao();
    await comOrganizacao(bancos.app, A.id, (c) =>
      registrar(c, { organizacaoId: A.id, acao: 'evento_isolado', alvoTipo: 'teste' }),
    );
  });
  afterAll(fecharBancos);

  it('login gera evento de auditoria', async () => {
    const u = await novoUsuario('aud');
    await entrar(bancos.app, { email: u.email, senha: SENHA });
    const r = await bancos.dono.query("SELECT 1 FROM auditoria.eventos WHERE acao = 'login_ok' AND usuario_id = $1", [u.id]);
    expect(r.rowCount).toBe(1);
  });

  it('eventos só aparecem para a organização dona', async () => {
    const dentro = await comOrganizacao(bancos.app, A.id, (c) =>
      c.query("SELECT 1 FROM auditoria.eventos WHERE acao = 'evento_isolado'"),
    );
    const fora = await comOrganizacao(bancos.app, B.id, (c) =>
      c.query("SELECT 1 FROM auditoria.eventos WHERE acao = 'evento_isolado'"),
    );
    expect(dentro.rowCount).toBe(1);
    expect(fora.rowCount).toBe(0);
  });

  it('a aplicação não consegue alterar ou apagar eventos', async () => {
    await expect(bancos.app.query("UPDATE auditoria.eventos SET acao = 'x'")).rejects.toThrow(/permission denied/);
    await expect(bancos.app.query('DELETE FROM auditoria.eventos')).rejects.toThrow(/permission denied/);
  });

  it('nem o dono do banco consegue alterar a auditoria (trigger)', async () => {
    await expect(bancos.dono.query("UPDATE auditoria.eventos SET acao = 'x'")).rejects.toThrow(/somente de inclusão/);
    await expect(bancos.dono.query('DELETE FROM auditoria.eventos')).rejects.toThrow(/somente de inclusão/);
    await expect(bancos.dono.query('TRUNCATE auditoria.eventos')).rejects.toThrow(/somente de inclusão/);
  });
});
