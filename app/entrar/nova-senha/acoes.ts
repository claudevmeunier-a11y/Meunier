'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { definirSenhaPropria } from '@/src/identidade/senha_temporaria';
import { ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE, sessaoBase } from '@/src/site/sessao';

export type EstadoNovaSenha = { erro?: string };

export async function novaSenhaAcao(_anterior: EstadoNovaSenha, dados: FormData): Promise<EstadoNovaSenha> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const novaSenha = String(dados.get('novaSenha') ?? '');
  const confirmacao = String(dados.get('confirmacao') ?? '');
  if (novaSenha !== confirmacao) return { erro: 'As senhas não conferem.' };
  try {
    await definirSenhaPropria(obterPool(), sessao.ctx.usuarioId, novaSenha);
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  (await cookies()).delete(NOME_COOKIE);
  redirect('/entrar?senha=nova');
}
