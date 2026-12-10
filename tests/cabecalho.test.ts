import { afterAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novoUsuario } from './apoio';
import { emailDoUsuario } from '../src/identidade/servico';

afterAll(fecharBancos);

describe('cabeçalho: e-mail do usuário logado', () => {
  it('devolve o e-mail do usuário ativo', async () => {
    const u = await novoUsuario(`cab-${curto()}`);
    expect(await emailDoUsuario(bancos.dono, u.id)).toBe(u.email);
  });

  it('devolve null para usuário inexistente', async () => {
    expect(await emailDoUsuario(bancos.dono, '00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});
