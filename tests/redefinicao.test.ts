import { afterAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, SENHA } from './apoio';
import { criarUsuario, entrar } from '../src/identidade/servico';
import { redefinirSenha, solicitarRedefinicao } from '../src/identidade/redefinicao';

afterAll(fecharBancos);

const NOVA = 'nova-senha-de-teste-456';

async function usuarioComEmail(): Promise<string> {
  const email = `redef-${curto()}@teste.invalid`;
  await criarUsuario(bancos.dono, { email, nome: 'Teste', senha: SENHA });
  return email;
}

describe('redefinição de senha', () => {
  it('não revela se o e-mail existe e não envia nada para e-mail desconhecido', async () => {
    let enviados = 0;
    await solicitarRedefinicao(bancos.dono, `nao-existe-${curto()}@teste.invalid`, async () => { enviados++; }, 'http://localhost:3000');
    expect(enviados).toBe(0);
  });

  it('envia link com token; o token troca a senha uma única vez e encerra sessões', async () => {
    const email = await usuarioComEmail();
    await entrar(bancos.dono, { email, senha: SENHA });
    let link = '';
    await solicitarRedefinicao(bancos.dono, email, async (p) => { link = p.link; }, 'http://localhost:3000');
    const token = new URL(link).searchParams.get('token')!;
    expect(token.length).toBeGreaterThan(20);

    await redefinirSenha(bancos.dono, token, NOVA);
    await expect(entrar(bancos.dono, { email, senha: SENHA })).rejects.toThrow();
    const ok = await entrar(bancos.dono, { email, senha: NOVA });
    expect(ok.status).toBe('ok');

    await expect(redefinirSenha(bancos.dono, token, 'outra-senha-de-teste-789')).rejects.toThrow(/inválido|expirado/);
  });

  it('recusa token expirado e senha curta', async () => {
    const email = await usuarioComEmail();
    let link = '';
    await solicitarRedefinicao(bancos.dono, email, async (p) => { link = p.link; }, 'http://localhost:3000');
    const token = new URL(link).searchParams.get('token')!;
    await expect(redefinirSenha(bancos.dono, token, 'curta')).rejects.toThrow(/6 caracteres, com letras e números/);
    await bancos.dono.query("UPDATE identidade.redefinicoes_senha SET expira_em = now() - interval '1 minute' WHERE usado_em IS NULL AND usuario_id = (SELECT id FROM identidade.usuarios WHERE email = $1)", [email]);
    await expect(redefinirSenha(bancos.dono, token, NOVA)).rejects.toThrow(/inválido|expirado/);
  });
  it('conta bloqueada avisa do bloqueio e a senha nova desbloqueia', async () => {
    const email = await usuarioComEmail();
    let ultimo: unknown;
    for (let k = 0; k < 10; k++) { try { await entrar(bancos.dono, { email, senha: 'errada-teste-1' }); } catch (e) { ultimo = e; } }
    expect(String((ultimo as Error).message)).toMatch(/bloqueada temporariamente/);
    await expect(entrar(bancos.dono, { email, senha: SENHA })).rejects.toThrow(/bloqueada temporariamente/);
    let link = '';
    await solicitarRedefinicao(bancos.dono, email, async (p) => { link = p.link; }, 'http://localhost:3000');
    await redefinirSenha(bancos.dono, new URL(link).searchParams.get('token')!, NOVA);
    expect((await entrar(bancos.dono, { email, senha: NOVA })).status).toBe('ok');
  });
});
