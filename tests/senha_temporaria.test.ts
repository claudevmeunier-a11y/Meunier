import { afterAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao, novoUsuario, SENHA } from './apoio';
import { entrar } from '../src/identidade/servico';
import { definirSenhaPropria, emitirSenhaTemporaria, gerarSenhaTemporaria } from '../src/identidade/senha_temporaria';

afterAll(fecharBancos);

async function moradorNaOrganizacao(orgId: string): Promise<string> {
  const u = await novoUsuario(`morador-${curto()}`);
  await bancos.dono.query(
    'INSERT INTO identidade.participacoes (organizacao_id, id, usuario_id, ativo) VALUES ($1, gen_random_uuid(), $2, true)',
    [orgId, u.id],
  );
  return u.email;
}

describe('senha temporária aleatória', () => {
  it('gera senha de 12 caracteres sem caracteres ambíguos e varia a cada chamada', () => {
    const a = gerarSenhaTemporaria();
    const b = gerarSenhaTemporaria();
    expect(a).toHaveLength(12);
    expect(a).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
    expect(a).not.toBe(b);
  });

  it('administrador emite senha; morador entra com ela e é obrigado a trocar', async () => {
    const org = await novaOrganizacao();
    const email = await moradorNaOrganizacao(org.id);
    const uid = (await bancos.dono.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0].id;
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };

    const senha = await emitirSenhaTemporaria(bancos.dono, ctx, uid);
    const ok = await entrar(bancos.dono, { email, senha });
    expect(ok.status).toBe('ok');
    if (ok.status === 'ok') expect(ok.trocaObrigatoria).toBe(true);

    await expect(entrar(bancos.dono, { email, senha: SENHA })).rejects.toThrow();
  });

  it('senha temporária expirada não entra', async () => {
    const org = await novaOrganizacao();
    const email = await moradorNaOrganizacao(org.id);
    const uid = (await bancos.dono.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0].id;
    const senha = await emitirSenhaTemporaria(bancos.dono, { organizacaoId: org.id, usuarioId: org.admin.id }, uid);
    await bancos.dono.query("UPDATE identidade.usuarios SET senha_temporaria_expira_em = now() - interval '1 minute' WHERE id = $1", [uid]);
    const r = await entrar(bancos.dono, { email, senha });
    expect(r.status).toBe('senha_expirada');
  });

  it('morador cria a própria senha; a troca pendente é encerrada e não se repete', async () => {
    const org = await novaOrganizacao();
    const email = await moradorNaOrganizacao(org.id);
    const uid = (await bancos.dono.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0].id;
    const senha = await emitirSenhaTemporaria(bancos.dono, { organizacaoId: org.id, usuarioId: org.admin.id }, uid);

    const nova = 'minha-propria-senha-789';
    await definirSenhaPropria(bancos.dono, uid, nova);
    const ok = await entrar(bancos.dono, { email, senha: nova });
    expect(ok.status).toBe('ok');
    if (ok.status === 'ok') expect(ok.trocaObrigatoria).toBe(false);
    await expect(entrar(bancos.dono, { email, senha })).rejects.toThrow();
    await expect(definirSenhaPropria(bancos.dono, uid, 'outra-senha-de-teste-000')).rejects.toThrow(/pendente/);
  });

  it('recusa senha curta na troca do primeiro acesso', async () => {
    const org = await novaOrganizacao();
    const email = await moradorNaOrganizacao(org.id);
    const uid = (await bancos.dono.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0].id;
    await emitirSenhaTemporaria(bancos.dono, { organizacaoId: org.id, usuarioId: org.admin.id }, uid);
    await expect(definirSenhaPropria(bancos.dono, uid, 'curta')).rejects.toThrow(/6 caracteres, com letras e números/);
  });
});
