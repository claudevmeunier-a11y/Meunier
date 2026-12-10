import 'server-only';
import { cookies } from 'next/headers';
import { validarSessao } from '../identidade/servico';
import { obterPool } from '../nucleo/pool';
import type { Contexto } from '../autorizacao/permissoes';

export const NOME_COOKIE = 'meunier_sessao';

/**
 * Sessão do administrador do site, lida do cookie httpOnly.
 * A organização do site vem de MEUNIER_ORG_ID; a permissão é conferida em cada operação.
 */
export async function sessaoAtual(): Promise<{ ctx: Contexto } | null> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!organizacaoId || !token) return null;
  const sessao = await validarSessao(obterPool(), token);
  if (!sessao) return null;
  return { ctx: { organizacaoId, usuarioId: sessao.usuarioId } };
}
