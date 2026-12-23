import type pg from 'pg';
import { validarSenhaNova } from './politica_senha';
import { transacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { hashSenha, hashToken, novoToken } from '../seguranca/cripto';
import { registrar } from '../auditoria/registro';

const VALIDADE_MINUTOS = 60;
const MAX_PEDIDOS_POR_HORA = 3;

function validarSenha(senha: string): void {
  validarSenhaNova(senha);
}

/**
 * Gera um link de redefinição e entrega ao envio de e-mail. Responde sempre
 * da mesma forma, para não revelar se o e-mail existe no sistema.
 */
export async function solicitarRedefinicao(
  pool: pg.Pool,
  email: string,
  enviar: (p: { para: string; link: string }) => Promise<void>,
  urlPublica: string,
): Promise<void> {
  const usuario = (await pool.query('SELECT id, email FROM identidade.usuarios WHERE email = $1', [email.trim().toLowerCase()])).rows[0];
  if (!usuario) return;

  const token = novoToken();
  const criado = await transacao(pool, async (c) => {
    const recentes = (
      await c.query(
        "SELECT count(*)::int AS n FROM identidade.redefinicoes_senha WHERE usuario_id = $1 AND criado_em > now() - interval '1 hour'",
        [usuario.id],
      )
    ).rows[0].n as number;
    if (recentes >= MAX_PEDIDOS_POR_HORA) return false;
    await c.query(
      `INSERT INTO identidade.redefinicoes_senha (usuario_id, token_hash, expira_em)
       VALUES ($1, $2, now() + make_interval(mins => $3::int))`,
      [usuario.id, hashToken(token), VALIDADE_MINUTOS],
    );
    await registrar(c, { usuarioId: usuario.id, acao: 'redefinicao_solicitada' });
    return true;
  });
  if (!criado) return;
  await enviar({ para: usuario.email, link: `${urlPublica}/entrar/redefinir?token=${token}` });
}

/** Troca a senha com um token válido, uma única vez. Encerra as sessões ativas. */
export async function redefinirSenha(pool: pg.Pool, token: string, novaSenha: string): Promise<void> {
  validarSenha(novaSenha);
  const senhaHash = await hashSenha(novaSenha);
  await transacao(pool, async (c) => {
    const r = (
      await c.query(
        `SELECT id, usuario_id FROM identidade.redefinicoes_senha
          WHERE token_hash = $1 AND usado_em IS NULL AND expira_em > now() FOR UPDATE`,
        [hashToken(token)],
      )
    ).rows[0];
    if (!r) throw new ErroValidacao('Link inválido ou expirado. Solicite um novo.');
    await c.query('UPDATE identidade.redefinicoes_senha SET usado_em = now() WHERE id = $1', [r.id]);
    // A senha nova desfaz o bloqueio por tentativas incorretas.
    await c.query('UPDATE identidade.usuarios SET senha_hash = $2, tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = $1', [r.usuario_id, senhaHash]);
    await c.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [r.usuario_id]);
    await registrar(c, { usuarioId: r.usuario_id, acao: 'senha_redefinida' });
  });
}

