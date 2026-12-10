'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revogarSessao } from '@/src/identidade/servico';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE, sessaoBase } from '@/src/site/sessao';

/** Encerra a sessão atual e volta ao login. */
export async function sairAcao(): Promise<void> {
  const sessao = await sessaoBase();
  if (sessao) await revogarSessao(obterPool(), sessao.sessaoId);
  (await cookies()).delete(NOME_COOKIE);
  redirect('/entrar');
}
