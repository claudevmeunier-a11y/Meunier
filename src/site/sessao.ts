import { MFA_ATIVO } from '../seguranca/politica';
import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '../identidade/servico';
import { obterPool } from '../nucleo/pool';
import type { Contexto } from '../autorizacao/permissoes';

export const NOME_COOKIE = 'meunier_sessao';

export type SessaoSite = { ctx: Contexto; sessaoId: string; mfaVerificado: boolean };

/** Sessão do usuário, sem exigir MFA. Usada só na tela de ativação do MFA. */
export async function sessaoBase(): Promise<SessaoSite | null> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!organizacaoId || !token) return null;
  const sessao = await validarSessao(obterPool(), token);
  if (!sessao) return null;
  return {
    ctx: { organizacaoId, usuarioId: sessao.usuarioId },
    sessaoId: sessao.sessaoId,
    mfaVerificado: sessao.mfaVerificado,
  };
}

/**
 * Sessão administrativa: exige MFA verificado no login.
 * Retorna null se não houver sessão e também se o MFA não tiver sido verificado.
 */
export async function sessaoAdministrativa(): Promise<SessaoSite | null> {
  const sessao = await sessaoBase();
  return !MFA_ATIVO || sessao?.mfaVerificado ? sessao : null;
}

/** Para as telas administrativas: sem sessão volta ao login; sem MFA verificado vai à ativação do MFA. */
export async function exigirAdministracao(): Promise<SessaoSite> {
  const base = await sessaoBase();
  if (!base) redirect('/entrar');
  if (MFA_ATIVO && !base.mfaVerificado) redirect('/admin/mfa');
  return base;
}
