import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { entrar } from '../src/identidade/servico.js';
import { cadastrarPessoa, definirPapeis, editarPessoa, listarPessoas, novaSenhaTemporaria, pessoaParaEdicao } from '../src/identidade/gestao_usuarios.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('gestão de pessoas e permissões', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let participacaoMorador: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('gestao-morador');
    participacaoMorador = await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('cadastra uma pessoa nova e devolve a senha temporária uma vez', async () => {
    const r = await cadastrarPessoa(app, admin, { email: 'nova.pessoa.teste@example.com', nome: 'Pessoa Teste', papeis: ['morador'] });
    expect(r.senhaTemporaria).toBeTruthy();
    expect(r.senhaTemporaria!.length).toBeGreaterThanOrEqual(12);
    const lista = await listarPessoas(app, admin);
    const nova = lista.find((p) => p.email === 'nova.pessoa.teste@example.com');
    expect(nova?.papeis).toEqual(['morador']);
  });

  it('administrativo edita perfis comuns; conta de gestor só outro gestor edita', async () => {
    const r = await cadastrarPessoa(app, admin, { email: 'editar.teste@example.com', nome: 'Antes', papeis: ['morador'] });
    const id = (await listarPessoas(app, admin)).find((p) => p.email === 'editar.teste@example.com')!.participacao_id as string;
    const adm = await novoUsuario('gestao-adm');
    await adicionarParticipante(app, admin, { email: adm.email, papeis: ['administrador'] });
    const ctxAdm = { organizacaoId: org.id, usuarioId: adm.id };
    // Em produção o papel Administrador tem usuarios.gerenciar (configurado na organização).
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
       SELECT organizacao_id, id, 'usuarios.gerenciar' FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'administrador' ON CONFLICT DO NOTHING`, [org.id]));
    // Administrador comum edita e gera senha de um perfil comum…
    expect(await pessoaParaEdicao(app, ctxAdm, id)).toMatchObject({ nome: 'Antes' });
    const senhaDoAdm = await novaSenhaTemporaria(app, ctxAdm, id);
    expect(senhaDoAdm).toBeTruthy();
    // …mas não mexe na conta do Gestor do sistema.
    const idGestor = (await listarPessoas(app, admin)).find((p) => p.usuario_id === admin.usuarioId)!.participacao_id as string;
    await expect(pessoaParaEdicao(app, ctxAdm, idGestor)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(editarPessoa(app, ctxAdm, idGestor, { nome: 'X Y', email: 'x@example.com' })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(novaSenhaTemporaria(app, ctxAdm, idGestor)).rejects.toBeInstanceOf(ErroAutorizacao);
    for (const ctx of [morador]) {
      await expect(pessoaParaEdicao(app, ctx, id)).rejects.toBeInstanceOf(ErroAutorizacao);
      await expect(editarPessoa(app, ctx, id, { nome: 'X Y', email: 'x@example.com' })).rejects.toBeInstanceOf(ErroAutorizacao);
      await expect(novaSenhaTemporaria(app, ctx, id)).rejects.toBeInstanceOf(ErroAutorizacao);
    }
    await expect(editarPessoa(app, admin, id, { nome: 'Depois', email: adm.email })).rejects.toThrow('outra conta');
    await expect(editarPessoa(app, admin, id, { nome: 'Depois', email: 'invalido' })).rejects.toBeInstanceOf(ErroValidacao);

    await editarPessoa(app, admin, id, { nome: 'Depois', email: 'Editar.Novo@example.com' });
    expect(await pessoaParaEdicao(app, admin, id)).toMatchObject({ nome: 'Depois', email: 'editar.novo@example.com', propria: false });
    expect((await entrar(app, { email: 'editar.novo@example.com', senha: senhaDoAdm })).status).toBe('ok');

    const nova = await novaSenhaTemporaria(app, admin, id);
    await expect(entrar(app, { email: 'editar.novo@example.com', senha: senhaDoAdm })).rejects.toThrow();
    expect(await entrar(app, { email: 'editar.novo@example.com', senha: nova })).toMatchObject({ trocaObrigatoria: true });
    const aud = await bancos.dono.query("SELECT dados::text AS d FROM auditoria.eventos WHERE organizacao_id = $1 AND acao IN ('pessoa_editada','senha_temporaria_emitida')", [org.id]);
    expect(aud.rows.some((l) => l.d.includes('editar.novo@example.com'))).toBe(true);
    expect(aud.rows.some((l) => l.d.includes(nova))).toBe(false);

    const minha = (await listarPessoas(app, admin)).find((p) => p.email === org.admin.email)!.participacao_id as string;
    await expect(novaSenhaTemporaria(app, admin, minha)).rejects.toThrow('Meu perfil');
  });

  it('não cadastra a mesma pessoa duas vezes', async () => {
    await expect(cadastrarPessoa(app, admin, { email: 'nova.pessoa.teste@example.com', nome: 'Outra', papeis: ['morador'] }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('exige papel e e-mail válido', async () => {
    await expect(cadastrarPessoa(app, admin, { email: 'semarroba', nome: 'Teste', papeis: ['morador'] })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarPessoa(app, admin, { email: 'ok.teste@example.com', nome: 'Teste', papeis: [] })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador sem permissão não cadastra nem altera papéis', async () => {
    await expect(cadastrarPessoa(app, morador, { email: 'outra.teste@example.com', nome: 'Outra', papeis: ['morador'] })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(definirPapeis(app, morador, participacaoMorador, ['administrador'])).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('altera os papéis de uma pessoa', async () => {
    await definirPapeis(app, admin, participacaoMorador, ['morador', 'gestor_sistema']);
    const p = (await listarPessoas(app, admin)).find((x) => x.participacao_id === participacaoMorador);
    expect(p?.papeis).toEqual(['gestor_sistema', 'morador']);
  });

  it('o administrador não pode tirar o próprio papel de administrador', async () => {
    const minha = (await listarPessoas(app, admin)).find((p) => p.email === org.admin.email);
    await expect(definirPapeis(app, admin, minha!.participacao_id, ['morador'])).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('isolamento: outra organização não vê as pessoas desta', async () => {
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    const lista = await listarPessoas(app, { organizacaoId: outra.id, usuarioId: outra.admin.id });
    expect(lista.find((p) => p.participacao_id === participacaoMorador)).toBeUndefined();
  });
});
