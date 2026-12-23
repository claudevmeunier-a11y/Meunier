import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novoUsuario, SENHA } from './apoio.js';
import { trocarEmail } from '../src/identidade/servico.js';

const app = bancos.app;

describe('troca do e-mail de acesso pela própria conta', () => {
  let a: { id: string; email: string };
  let b: { id: string; email: string };
  beforeAll(async () => { a = await novoUsuario('troca_email_a'); b = await novoUsuario('troca_email_b'); });
  afterAll(fecharBancos);

  it('exige a senha atual, recusa e-mail inválido ou já usado e troca encerrando as sessões', async () => {
    const senha = SENHA;
    const atual = a.email;
    const outro = b.email;
    await expect(trocarEmail(app, a.id, { senhaAtual: 'errada-123', novoEmail: 'novo@exemplo.invalid' })).rejects.toThrow('Senha atual incorreta');
    await expect(trocarEmail(app, a.id, { senhaAtual: senha, novoEmail: 'invalido' })).rejects.toThrow('e-mail válido');
    await expect(trocarEmail(app, a.id, { senhaAtual: senha, novoEmail: outro })).rejects.toThrow('outra conta');
    const r = await trocarEmail(app, a.id, { senhaAtual: senha, novoEmail: ' Novo.Login@Exemplo.invalid ' });
    expect(r).toEqual({ anterior: atual, novo: 'novo.login@exemplo.invalid' });
    const sessoesAtivas = (await bancos.dono.query('SELECT count(*)::int n FROM identidade.sessoes WHERE usuario_id = $1 AND revogada_em IS NULL', [a.id])).rows[0].n;
    expect(sessoesAtivas).toBe(0);
  });
});
