import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutenticacao } from '../nucleo/erros';
import { entrar, revogarSessao, type ResultadoEntrada } from './servico';

/** Prazo da conta de candidato a morador, contado a partir do cadastro. */
export const DIAS_CONTA_CANDIDATO = 30;

/**
 * Entrada do candidato a morador: e-mail e senha, sem MFA.
 * Reusa `entrar` (limites, bloqueio e auditoria) e depois exige que a pessoa
 * seja candidata nesta organização, com a conta ainda dentro do prazo.
 * Sessão de outro perfil é revogada imediatamente.
 */
export async function entrarCandidato(
  pool: pg.Pool,
  p: { organizacaoId: string; email: string; senha: string; ip?: string },
): Promise<Extract<ResultadoEntrada, { status: 'ok' }>> {
  const resultado = await entrar(pool, { email: p.email, senha: p.senha, ip: p.ip });
  if (resultado.status !== 'ok') throw new ErroAutenticacao('Credenciais inválidas');

  const dentroDoPrazo = await comOrganizacao(pool, p.organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT (p.criado_em + make_interval(days => $3::int)) > now() AS dentro_do_prazo
       FROM identidade.participacoes p
       JOIN identidade.participacao_papeis pp
         ON pp.organizacao_id = p.organizacao_id AND pp.participacao_id = p.id
       JOIN identidade.papeis pa
         ON pa.organizacao_id = pp.organizacao_id AND pa.id = pp.papel_id
      WHERE p.organizacao_id = $1 AND p.usuario_id = $2 AND p.ativo
        AND pa.codigo = 'candidato'
      LIMIT 1`,
      [p.organizacaoId, resultado.usuarioId, DIAS_CONTA_CANDIDATO],
    );
    return r.rows[0]?.dentro_do_prazo === true;
  });

  if (!dentroDoPrazo) {
    await revogarSessao(pool, resultado.sessaoId);
    throw new ErroAutenticacao('Credenciais inválidas');
  }
  return resultado;
}
