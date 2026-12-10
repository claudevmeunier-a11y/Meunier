'use server';
import { redirect } from 'next/navigation';
import { redefinirSenha } from '@/src/identidade/redefinicao';
import { ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';

export type EstadoRedefinir = { erro?: string };

export async function redefinirAcao(_anterior: EstadoRedefinir, dados: FormData): Promise<EstadoRedefinir> {
  const token = String(dados.get('token') ?? '');
  const novaSenha = String(dados.get('novaSenha') ?? '');
  const confirmacao = String(dados.get('confirmacao') ?? '');
  if (novaSenha !== confirmacao) return { erro: 'As senhas não conferem.' };
  try {
    await redefinirSenha(obterPool(), token, novaSenha);
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  redirect('/entrar?redefinida=1');
}
