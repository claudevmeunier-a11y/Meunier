'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { entrar } from '@/src/identidade/servico';
import { ErroAutenticacao, ErroLimite } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE } from '@/src/site/sessao';
import { destinoSeguro } from '@/src/site/destino';

export type EstadoEntrada = { erro?: string; pedirMfa?: boolean };


export async function entrarAcao(_anterior: EstadoEntrada, dados: FormData): Promise<EstadoEntrada> {
  const email = String(dados.get('email') ?? '');
  const senha = String(dados.get('senha') ?? '');
  const codigoMfa = String(dados.get('codigo') ?? '').trim() || undefined;
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim();

  let resultado;
  try {
    resultado = await entrar(obterPool(), { email, senha, codigoMfa, ip });
  } catch (erro) {
    if (erro instanceof ErroAutenticacao || erro instanceof ErroLimite) return { erro: erro.message };
    throw erro;
  }
  if (resultado.status === 'mfa_requerido') {
    return { pedirMfa: true, erro: 'Digite o código do seu aplicativo autenticador.' };
  }

  (await cookies()).set(NOME_COOKIE, resultado.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60,
  });
  redirect(destinoSeguro(dados.get('destino')));
}
