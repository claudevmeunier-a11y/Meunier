import { MFA_ATIVO } from '../seguranca/politica';
import { validarSenhaNova } from './politica_senha';
import type pg from 'pg';
import { transacao } from '../nucleo/db';
import { ErroAutenticacao, ErroLimite, ErroValidacao } from '../nucleo/erros';
import { cifrar, decifrar, hashSenha, hashToken, novoToken, verificarSenha } from '../seguranca/cripto';
import { novoSegredo, passoDoCodigo } from '../seguranca/totp';
import { registrar } from '../auditoria/registro';

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MINUTOS = 15;
const SESSAO_HORAS = 8;
/** Sem atividade por este tempo, a sessão é encerrada e a pessoa volta ao login. */
export const INATIVIDADE_MINUTOS = 30;
const LIMITE_POR_IP = 30;
const JANELA_IP_MINUTOS = 15;
const SESSOES_MAX = 5;

export type ResultadoEntrada =
  | { status: 'ok'; token: string; sessaoId: string; usuarioId: string; trocaObrigatoria: boolean }
  | { status: 'senha_expirada' }
  | { status: 'mfa_requerido' };

type Desfecho = ResultadoEntrada | { status: 'invalido' } | { status: 'bloqueado' };

export const MENSAGEM_CONTA_BLOQUEADA = 'Conta bloqueada temporariamente por tentativas incorretas. Aguarde alguns minutos ou redefina a senha.';

let senhaDeReferencia: string | undefined;

export async function criarUsuario(pool: pg.Pool, p: { email: string; nome: string; senha: string }): Promise<string> {
  validarSenha(p.senha);
  const r = await pool.query(
    'INSERT INTO identidade.usuarios (email, nome, senha_hash) VALUES ($1, $2, $3) RETURNING id',
    [p.email.trim().toLowerCase(), p.nome, await hashSenha(p.senha)],
  );
  return r.rows[0].id as string;
}

function validarSenha(senha: string): void {
  validarSenhaNova(senha);
}

/**
 * Entrada no sistema. Limites: 5 falhas por conta (bloqueio de 15 min),
 * 30 tentativas por IP em 15 min, 5 sessões ativas por usuário.
 */
export async function entrar(
  pool: pg.Pool,
  p: { email: string; senha: string; codigoMfa?: string; ip?: string },
): Promise<ResultadoEntrada> {
  const email = p.email.trim().toLowerCase();

  if (p.ip) {
    const r = await pool.query(
      `SELECT count(*)::int AS n FROM identidade.tentativas_acesso
        WHERE ip = $1 AND criado_em > now() - make_interval(mins => $2::int)`,
      [p.ip, JANELA_IP_MINUTOS],
    );
    if (r.rows[0].n >= LIMITE_POR_IP) throw new ErroLimite('Muitas tentativas. Aguarde alguns minutos.');
  }

  // O desfecho é devolvido (e não lançado) para que falhas e bloqueios sejam gravados.
  const desfecho = await transacao(pool, async (c): Promise<Desfecho> => {
    const u = (
      await c.query(
        `SELECT id, senha_hash, mfa_ativo, mfa_segredo_cifrado, mfa_ultimo_passo,
                tentativas_falhas, bloqueado_ate, ativo,
                troca_senha_obrigatoria, senha_temporaria_expira_em
           FROM identidade.usuarios WHERE email = $1 FOR UPDATE`,
        [email],
      )
    ).rows[0];

    await c.query('INSERT INTO identidade.tentativas_acesso (ip, usuario_id) VALUES ($1, $2)', [p.ip ?? null, u?.id ?? null]);

    if (!u) {
      await verificarSenha(p.senha, await senhaFantasma());
      await registrar(c, { acao: 'login_falhou', dados: { ip: p.ip ?? null } });
      return { status: 'invalido' };
    }
    if (!u.ativo) {
      await registrar(c, { usuarioId: u.id, acao: 'login_conta_inativa' });
      return { status: 'invalido' };
    }
    if (u.bloqueado_ate && new Date(u.bloqueado_ate) > new Date()) {
      await registrar(c, { usuarioId: u.id, acao: 'login_bloqueado' });
      return { status: 'bloqueado' };
    }

    if (!(await verificarSenha(p.senha, u.senha_hash))) return falha(c, u, 'login_falhou');

    let passo: number | null = null;
    if (MFA_ATIVO && u.mfa_ativo) {
      if (!p.codigoMfa) return { status: 'mfa_requerido' };
      passo = passoDoCodigo(decifrar(u.mfa_segredo_cifrado), p.codigoMfa);
      // Passo inválido ou já usado (reuso dentro da janela) é tratado como falha.
      if (passo === null || (u.mfa_ultimo_passo !== null && passo <= Number(u.mfa_ultimo_passo))) {
        return falha(c, u, 'mfa_falhou');
      }
    }

    if (u.senha_temporaria_expira_em && new Date(u.senha_temporaria_expira_em) < new Date()) {
      await registrar(c, { usuarioId: u.id, acao: 'login_senha_temporaria_expirada' });
      return { status: 'senha_expirada' };
    }

    const token = novoToken();
    const sessaoId = (
      await c.query(
        `INSERT INTO identidade.sessoes (usuario_id, token_hash, mfa_verificado, expira_em)
         VALUES ($1, $2, $3, now() + make_interval(hours => $4::int)) RETURNING id`,
        [u.id, hashToken(token), u.mfa_ativo, SESSAO_HORAS],
      )
    ).rows[0].id as string;
    await c.query(
      `UPDATE identidade.usuarios
          SET tentativas_falhas = 0, bloqueado_ate = NULL, mfa_ultimo_passo = COALESCE($2, mfa_ultimo_passo)
        WHERE id = $1`,
      [u.id, passo],
    );
    await c.query(
      `UPDATE identidade.sessoes SET revogada_em = now()
        WHERE id IN (
          SELECT id FROM identidade.sessoes
           WHERE usuario_id = $1 AND revogada_em IS NULL AND expira_em > now()
           ORDER BY criado_em DESC OFFSET $2
        )`,
      [u.id, SESSOES_MAX],
    );
    await registrar(c, { usuarioId: u.id, acao: 'login_ok', alvoTipo: 'sessao', alvoId: sessaoId });
    return { status: 'ok', token, sessaoId, usuarioId: u.id, trocaObrigatoria: u.troca_senha_obrigatoria };
  });

  if (desfecho.status === 'invalido') throw new ErroAutenticacao('Credenciais inválidas');
  if (desfecho.status === 'bloqueado') throw new ErroAutenticacao(MENSAGEM_CONTA_BLOQUEADA);
  return desfecho;
}

async function falha(c: pg.PoolClient, u: { id: string; tentativas_falhas: number }, acao: string): Promise<Desfecho> {
  const falhas = u.tentativas_falhas + 1;
  const bloquear = falhas >= MAX_TENTATIVAS;
  // A tentativa que completa o limite já avisa do bloqueio.
  await c.query('UPDATE identidade.usuarios SET tentativas_falhas = $2, bloqueado_ate = $3 WHERE id = $1', [
    u.id,
    bloquear ? 0 : falhas,
    bloquear ? new Date(Date.now() + BLOQUEIO_MINUTOS * 60_000) : null,
  ]);
  await registrar(c, { usuarioId: u.id, acao, dados: { bloqueada: bloquear } });
  return { status: bloquear ? 'bloqueado' : 'invalido' };
}

async function senhaFantasma(): Promise<string> {
  senhaDeReferencia ??= await hashSenha('referencia-sem-usuario');
  return senhaDeReferencia;
}

export async function validarSessao(
  pool: pg.Pool,
  token: string,
): Promise<{ sessaoId: string; usuarioId: string; mfaVerificado: boolean } | null> {
  const r = await pool.query(
    `SELECT s.id, s.usuario_id, s.mfa_verificado
       FROM identidade.sessoes s JOIN identidade.usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = $1 AND s.revogada_em IS NULL AND s.expira_em > now() AND u.ativo
        AND s.ultimo_acesso_em > now() - make_interval(mins => $2::int)`,
    [hashToken(token), INATIVIDADE_MINUTOS],
  );
  const linha = r.rows[0];
  if (!linha) return null;
  // Renova o último acesso no máximo a cada minuto, para não gravar a cada clique.
  await pool.query(
    `UPDATE identidade.sessoes SET ultimo_acesso_em = now()
      WHERE id = $1 AND ultimo_acesso_em < now() - interval '1 minute'`,
    [linha.id],
  );
  return { sessaoId: linha.id, usuarioId: linha.usuario_id, mfaVerificado: linha.mfa_verificado };
}

export async function revogarSessao(pool: pg.Pool, sessaoId: string): Promise<void> {
  await pool.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE id = $1 AND revogada_em IS NULL', [sessaoId]);
}

/** Troca a senha exigindo a atual e encerra todas as sessões do usuário. */
export async function trocarSenha(
  pool: pg.Pool,
  usuarioId: string,
  p: { senhaAtual: string; novaSenha: string },
): Promise<void> {
  // Troca feita pela própria conta logada: regra única de senha.
  validarSenhaNova(p.novaSenha);
  await transacao(pool, async (c) => {
    const u = (await c.query('SELECT senha_hash FROM identidade.usuarios WHERE id = $1 FOR UPDATE', [usuarioId])).rows[0];
    if (!u || !(await verificarSenha(p.senhaAtual, u.senha_hash))) {
      throw new ErroAutenticacao('Senha atual incorreta');
    }
    await c.query('UPDATE identidade.usuarios SET senha_hash = $2 WHERE id = $1', [usuarioId, await hashSenha(p.novaSenha)]);
    await c.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId]);
    await registrar(c, { usuarioId, acao: 'senha_alterada' });
  });
}

/**
 * Troca o e-mail de login da própria conta, exigindo a senha atual. Encerra todas as sessões e invalida
 * links de redefinição pendentes. Devolve o e-mail anterior (para o aviso de segurança).
 */
export async function trocarEmail(pool: pg.Pool, usuarioId: string, p: { senhaAtual: string; novoEmail: string }): Promise<{ anterior: string; novo: string }> {
  const novo = p.novoEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novo) || novo.length > 200) throw new ErroValidacao('Informe um e-mail válido');
  return transacao(pool, async (c) => {
    const u = (await c.query('SELECT email, senha_hash FROM identidade.usuarios WHERE id = $1 FOR UPDATE', [usuarioId])).rows[0];
    if (!u || !(await verificarSenha(p.senhaAtual, u.senha_hash))) throw new ErroAutenticacao('Senha atual incorreta');
    if (u.email === novo) throw new ErroValidacao('Este já é o seu e-mail de acesso');
    if ((await c.query('SELECT 1 FROM identidade.usuarios WHERE email = $1 AND id <> $2', [novo, usuarioId])).rowCount) {
      throw new ErroValidacao('Este e-mail já é usado por outra conta');
    }
    await c.query('UPDATE identidade.usuarios SET email = $2 WHERE id = $1', [usuarioId, novo]);
    await c.query('UPDATE identidade.redefinicoes_senha SET usado_em = now() WHERE usuario_id = $1 AND usado_em IS NULL', [usuarioId]);
    await c.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId]);
    await registrar(c, { usuarioId, acao: 'email_alterado', dados: { anterior: u.email, novo } });
    return { anterior: u.email as string, novo };
  });
}

/** Gera o segredo de MFA. Só fica ativo após confirmação com um código válido. */
export async function iniciarMfa(pool: pg.Pool, usuarioId: string): Promise<{ segredo: string; uri: string }> {
  return transacao(pool, async (c) => {
    const u = (await c.query('SELECT email, mfa_ativo FROM identidade.usuarios WHERE id = $1', [usuarioId])).rows[0];
    if (!u) throw new ErroValidacao('Usuário não encontrado');
    if (u.mfa_ativo) throw new ErroValidacao('MFA já está ativo');
    const segredo = novoSegredo();
    await c.query('UPDATE identidade.usuarios SET mfa_segredo_cifrado = $2 WHERE id = $1', [usuarioId, cifrar(segredo)]);
    const uri = `otpauth://totp/Meunier:${encodeURIComponent(u.email)}?secret=${segredo}&issuer=Meunier`;
    return { segredo, uri };
  });
}

export async function confirmarMfa(pool: pg.Pool, usuarioId: string, codigo: string): Promise<void> {
  await transacao(pool, async (c) => {
    const u = (
      await c.query('SELECT mfa_segredo_cifrado, mfa_ativo FROM identidade.usuarios WHERE id = $1', [usuarioId])
    ).rows[0];
    if (!u?.mfa_segredo_cifrado || u.mfa_ativo) throw new ErroValidacao('Não há MFA pendente de confirmação');
    const passo = passoDoCodigo(decifrar(u.mfa_segredo_cifrado), codigo);
    if (passo === null) throw new ErroValidacao('Código inválido');
    await c.query('UPDATE identidade.usuarios SET mfa_ativo = true, mfa_ultimo_passo = $2 WHERE id = $1', [usuarioId, passo]);
    await registrar(c, { usuarioId, acao: 'mfa_ativado' });
  });
}

/** E-mail do usuário logado, para mostrar no cabeçalho. */
export async function emailDoUsuario(pool: pg.Pool, usuarioId: string): Promise<string | null> {
  const r = await pool.query('SELECT email FROM identidade.usuarios WHERE id = $1 AND ativo', [usuarioId]);
  return r.rows[0]?.email ?? null;
}
