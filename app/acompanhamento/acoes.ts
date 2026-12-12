'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { entrarCandidato } from '@/src/identidade/login_candidato';
import { ErroAutenticacao, ErroLimite } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE } from '@/src/site/sessao';

export type EstadoEntradaCandidato = { erro?: string };

export async function entrarCandidatoAcao(_anterior: EstadoEntradaCandidato, dados: FormData): Promise<EstadoEntradaCandidato> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Acompanhamento indisponível no momento.' };
  const email = String(dados.get('email') ?? '');
  const senha = String(dados.get('senha') ?? '');

  let resultado;
  try {
    resultado = await entrarCandidato(obterPool(), { organizacaoId, email, senha });
  } catch (erro) {
    if (erro instanceof ErroAutenticacao || erro instanceof ErroLimite) return { erro: erro.message };
    throw erro;
  }

  (await cookies()).set(NOME_COOKIE, resultado.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60,
  });
  redirect('/acompanhamento');
}
