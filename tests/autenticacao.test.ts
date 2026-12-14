import { MFA_ATIVO } from '../src/seguranca/politica.js';
import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novoUsuario, SENHA } from './apoio.js';
import { ErroAutenticacao, ErroValidacao } from '../src/nucleo/erros.js';
import { confirmarMfa, criarUsuario, entrar, iniciarMfa, INATIVIDADE_MINUTOS, revogarSessao, validarSessao } from '../src/identidade/servico.js';
import { hashSenha, verificarSenha } from '../src/seguranca/cripto.js';
import { codigo } from '../src/seguranca/totp.js';

const app = bancos.app;

describe('autenticação', () => {
  afterAll(fecharBancos);

  it('senha é armazenada como hash e verificada corretamente', async () => {
    const h = await hashSenha('uma-senha-longa-123');
    expect(h).not.toContain('uma-senha-longa-123');
    expect(await verificarSenha('uma-senha-longa-123', h)).toBe(true);
    expect(await verificarSenha('outra-senha-errada', h)).toBe(false);
  });

  it('rejeita senha curta', async () => {
    await expect(
      criarUsuario(app, { email: 'curta@teste.invalid', nome: 'Curta', senha: 'curta' }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('login válido gera sessão; a sessão pode ser revogada', async () => {
    const u = await novoUsuario('login');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect((await validarSessao(app, r.token))?.usuarioId).toBe(u.id);
    await revogarSessao(app, r.sessaoId);
    expect(await validarSessao(app, r.token)).toBeNull();
  });

  it('o token não aparece em texto puro no banco', async () => {
    const u = await novoUsuario('hash');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    if (r.status !== 'ok') throw new Error('esperado login');
    const achou = await bancos.dono.query('SELECT 1 FROM identidade.sessoes WHERE token_hash = $1', [r.token]);
    expect(achou.rowCount).toBe(0);
  });

  it('sessão expirada não é aceita', async () => {
    const u = await novoUsuario('expira');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    if (r.status !== 'ok') throw new Error('esperado login');
    await bancos.dono.query("UPDATE identidade.sessoes SET expira_em = now() - interval '1 minute' WHERE id = $1", [r.sessaoId]);
    expect(await validarSessao(app, r.token)).toBeNull();
  });

  it('sessão sem atividade pelo tempo limite é encerrada; com atividade continua válida', async () => {
    const u = await novoUsuario('inativa');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    if (r.status !== 'ok') throw new Error('esperado login');
    await bancos.dono.query(
      "UPDATE identidade.sessoes SET ultimo_acesso_em = now() - make_interval(mins => $2::int) WHERE id = $1",
      [r.sessaoId, INATIVIDADE_MINUTOS + 1],
    );
    expect(await validarSessao(app, r.token)).toBeNull();
  });

  it('acesso renova o tempo de inatividade', async () => {
    const u = await novoUsuario('renova');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    if (r.status !== 'ok') throw new Error('esperado login');
    await bancos.dono.query(
      "UPDATE identidade.sessoes SET ultimo_acesso_em = now() - interval '2 minutes' WHERE id = $1",
      [r.sessaoId],
    );
    expect((await validarSessao(app, r.token))?.usuarioId).toBe(u.id);
    const { rows } = await bancos.dono.query('SELECT ultimo_acesso_em > now() - interval \'1 minute\' AS fresco FROM identidade.sessoes WHERE id = $1', [r.sessaoId]);
    expect(rows[0].fresco).toBe(true);
  });

  it('senha errada gera erro genérico (sem revelar se a conta existe)', async () => {
    const u = await novoUsuario('generico');
    await expect(entrar(app, { email: u.email, senha: 'errada-errada-1' })).rejects.toBeInstanceOf(ErroAutenticacao);
    await expect(entrar(app, { email: 'inexistente@teste.invalid', senha: 'errada-errada-1' })).rejects.toBeInstanceOf(ErroAutenticacao);
  });

  it('cinco falhas bloqueiam a conta, inclusive com a senha correta', async () => {
    const u = await novoUsuario('bloqueio');
    for (let i = 0; i < 5; i++) {
      await expect(entrar(app, { email: u.email, senha: 'errada-errada-1' })).rejects.toBeInstanceOf(ErroAutenticacao);
    }
    await expect(entrar(app, { email: u.email, senha: SENHA })).rejects.toBeInstanceOf(ErroAutenticacao);
    // Simula a passagem do tempo de bloqueio.
    await bancos.dono.query('UPDATE identidade.usuarios SET bloqueado_ate = now() - interval \'1 minute\' WHERE id = $1', [u.id]);
    expect((await entrar(app, { email: u.email, senha: SENHA })).status).toBe('ok');
  });

  it.skipIf(!MFA_ATIVO)('MFA: após ativação, o login exige código TOTP válido', async () => {
    const u = await novoUsuario('mfa');
    const { segredo } = await iniciarMfa(app, u.id);
    await confirmarMfa(app, u.id, codigo(segredo, Date.now()));

    expect(await entrar(app, { email: u.email, senha: SENHA })).toEqual({ status: 'mfa_requerido' });
    await expect(entrar(app, { email: u.email, senha: SENHA, codigoMfa: '000000' })).rejects.toBeInstanceOf(ErroAutenticacao);

    const ok = await entrar(app, { email: u.email, senha: SENHA, codigoMfa: codigo(segredo, Date.now() + 30_000) });
    expect(ok.status).toBe('ok');
    if (ok.status === 'ok') {
      const sessao = await validarSessao(app, ok.token);
      expect(sessao?.mfaVerificado).toBe(true);
    }
  });

  it('MFA não ativa sem confirmação com código válido', async () => {
    const u = await novoUsuario('mfapend');
    await iniciarMfa(app, u.id);
    await expect(confirmarMfa(app, u.id, '000000')).rejects.toBeInstanceOf(ErroValidacao);
    const r = await bancos.dono.query('SELECT mfa_ativo FROM identidade.usuarios WHERE id = $1', [u.id]);
    expect(r.rows[0].mfa_ativo).toBe(false);
  });
});
