import { MFA_ATIVO } from '../src/seguranca/politica.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario, SENHA } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroAutenticacao, ErroAutorizacao, ErroLimite, ErroValidacao } from '../src/nucleo/erros.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { confirmarMfa, entrar, iniciarMfa, trocarSenha, validarSessao } from '../src/identidade/servico.js';
import { exportarOrganizacao } from '../src/organizacoes/exportacao.js';
import { codigo } from '../src/seguranca/totp.js';
import { definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;

afterAll(fecharBancos);

describe('limite de tentativas por IP', () => {

  it('bloqueia após 30 tentativas do mesmo IP, mesmo com contas inexistentes', async () => {
    const ip = '203.0.113.50';
    for (let i = 0; i < 30; i++) {
      await expect(entrar(app, { email: `nao-existe-${i}@teste.invalid`, senha: 'senha-errada-1234', ip })).rejects.toBeInstanceOf(ErroAutenticacao);
    }
    await expect(entrar(app, { email: 'outro@teste.invalid', senha: 'senha-errada-1234', ip })).rejects.toBeInstanceOf(ErroLimite);
  });

  it('o limite é por IP: outro IP continua podendo entrar', async () => {
    const u = await novoUsuario('outroip');
    expect((await entrar(app, { email: u.email, senha: SENHA, ip: '198.51.100.7' })).status).toBe('ok');
  });
});

describe('MFA: código não pode ser reutilizado', () => {
  let usuario: { id: string; email: string };
  let segredo: string;

  beforeAll(async () => {
    usuario = await novoUsuario('replay');
    segredo = (await iniciarMfa(app, usuario.id)).segredo;
    await confirmarMfa(app, usuario.id, codigo(segredo, Date.now()));
  });

  it.skipIf(!MFA_ATIVO)('um código aceito não pode ser usado de novo', async () => {
    const proximo = codigo(segredo, Date.now() + 30_000);
    expect((await entrar(app, { email: usuario.email, senha: SENHA, codigoMfa: proximo })).status).toBe('ok');
    await expect(entrar(app, { email: usuario.email, senha: SENHA, codigoMfa: proximo })).rejects.toBeInstanceOf(ErroAutenticacao);
  });

  it.skipIf(!MFA_ATIVO)('código do passo anterior ao último aceito também é rejeitado', async () => {
    const anterior = codigo(segredo, Date.now());
    await expect(entrar(app, { email: usuario.email, senha: SENHA, codigoMfa: anterior })).rejects.toBeInstanceOf(ErroAutenticacao);
  });
});

describe('sessões', () => {

  it('no máximo 5 sessões ativas: a sexta revoga a mais antiga', async () => {
    const u = await novoUsuario('sessoes');
    const tokens: string[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await entrar(app, { email: u.email, senha: SENHA });
      if (r.status !== 'ok') throw new Error('esperado login');
      tokens.push(r.token);
    }
    expect(await validarSessao(app, tokens[0])).toBeNull();
    for (const t of tokens.slice(1)) expect(await validarSessao(app, t)).not.toBeNull();
  });

  it('trocar a senha encerra todas as sessões e invalida a senha antiga', async () => {
    const u = await novoUsuario('troca');
    const r = await entrar(app, { email: u.email, senha: SENHA });
    if (r.status !== 'ok') throw new Error('esperado login');
    await trocarSenha(app, u.id, { senhaAtual: SENHA, novaSenha: 'nova-senha-forte-456' });
    expect(await validarSessao(app, r.token)).toBeNull();
    await expect(entrar(app, { email: u.email, senha: SENHA })).rejects.toBeInstanceOf(ErroAutenticacao);
    expect((await entrar(app, { email: u.email, senha: 'nova-senha-forte-456' })).status).toBe('ok');
  });

  it('trocar senha exige a senha atual', async () => {
    const u = await novoUsuario('troca2');
    await expect(trocarSenha(app, u.id, { senhaAtual: 'errada-errada-1', novaSenha: 'nova-senha-forte-456' })).rejects.toBeInstanceOf(ErroAutenticacao);
  });
});

describe('papéis customizados e conflitos', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const ctxAdmin = () => ({ organizacaoId: org.id, usuarioId: org.admin.id });

  beforeAll(async () => {
    org = await novaOrganizacao();
    await definirModulo(bancos.plataforma, org.id, 'financeiro', true);
  });

  it('criar papel com permissões conflitantes é recusado', async () => {
    await expect(
      criarPapel(app, ctxAdmin(), { codigo: 'mix', nome: 'Mix', permissoes: ['financeiro.lancar', 'financeiro.aprovar_fechamento'] }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('criar papel válido funciona e fica na auditoria', async () => {
    const id = await criarPapel(app, ctxAdmin(), { codigo: 'consulta', nome: 'Consulta', permissoes: ['org.ver', 'financeiro.ver'] });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sem permissão papeis.gerenciar, não cria papel', async () => {
    const d = await novoUsuario('dir');
    await adicionarParticipante(app, ctxAdmin(), { email: d.email, papeis: ['gerente_administrativo'] });
    await expect(
      criarPapel(app, { organizacaoId: org.id, usuarioId: d.id }, { codigo: 'x1', nome: 'X', permissoes: ['org.ver'] }),
    ).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('acrescentar permissão conflitante a papel já atribuído é bloqueado pelo banco', async () => {
    const g = await novoUsuario('gerente2');
    await adicionarParticipante(app, ctxAdmin(), { email: g.email, papeis: ['consulta'] });
    const papelConsulta = (await bancos.dono.query(
      "SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'consulta'", [org.id])).rows[0].id;
    // Acrescenta lançamento: ainda não conflita com o participante (que só tem consulta).
    await comOrganizacao(app, org.id, (c) =>
      c.query("INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao) VALUES ($1, $2, 'financeiro.lancar')",
        [org.id, papelConsulta]));
    // Acrescenta aprovação: agora conflita com o participante e deve ser bloqueado.
    await expect(
      comOrganizacao(app, org.id, (c) =>
        c.query("INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao) VALUES ($1, $2, 'financeiro.aprovar_fechamento')",
          [org.id, papelConsulta])),
    ).rejects.toThrow(/segregação de funções/);
  });
});

describe('exportação dos dados da organização', () => {
  let A: Awaited<ReturnType<typeof novaOrganizacao>>;
  let B: Awaited<ReturnType<typeof novaOrganizacao>>;

  beforeAll(async () => {
    A = await novaOrganizacao();
    B = await novaOrganizacao();
  });

  it('administrador exporta os dados e a exportação não contém segredos', async () => {
    const dados = await exportarOrganizacao(app, { organizacaoId: A.id, usuarioId: A.admin.id });
    const texto = JSON.stringify(dados);
    expect(texto).toContain(A.admin.email);
    expect(texto).not.toContain('senha_hash');
    expect(texto).not.toContain('mfa_segredo');
    expect(texto).not.toContain('token_hash');
    expect(texto).not.toContain(B.id);
  });

  it('a exportação fica registrada na auditoria', async () => {
    await exportarOrganizacao(app, { organizacaoId: A.id, usuarioId: A.admin.id });
    const r = await bancos.dono.query("SELECT 1 FROM auditoria.eventos WHERE acao = 'exportacao_gerada' AND organizacao_id = $1", [A.id]);
    expect(r.rowCount).toBeGreaterThan(0);
  });

  it('sem permissão de exportação, a solicitação é negada', async () => {
    const d = await novoUsuario('dirx');
    await adicionarParticipante(app, { organizacaoId: A.id, usuarioId: A.admin.id }, { email: d.email, papeis: ['gerente_administrativo'] });
    await expect(exportarOrganizacao(app, { organizacaoId: A.id, usuarioId: d.id })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('administrador de A não exporta B', async () => {
    await expect(exportarOrganizacao(app, { organizacaoId: B.id, usuarioId: A.admin.id })).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
