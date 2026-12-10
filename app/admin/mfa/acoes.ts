'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { confirmarMfa, revogarSessao } from '@/src/identidade/servico';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE, sessaoBase } from '@/src/site/sessao';

export async function confirmarMfaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  let msg = 'MFA ativado. Saia e entre novamente com o código do aplicativo.';
  let tipo = 'ok';
  try {
    await confirmarMfa(obterPool(), sessao.ctx.usuarioId, String(fd.get('codigo') ?? '').trim());
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao confirmar o código.';
  }
  redirect(`/admin/mfa?${tipo}=${encodeURIComponent(msg)}`);
}

export async function sairAcao(): Promise<void> {
  const sessao = await sessaoBase();
  if (sessao) await revogarSessao(obterPool(), sessao.sessaoId);
  (await cookies()).delete(NOME_COOKIE);
  redirect('/entrar');
}
