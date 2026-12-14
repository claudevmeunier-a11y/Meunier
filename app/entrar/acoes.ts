'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { entrar } from '@/src/identidade/servico';
import { ErroAutenticacao, ErroLimite } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { NOME_COOKIE } from '@/src/site/sessao';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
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
  if (resultado.status === 'senha_expirada') {
    return { erro: 'Sua senha temporária expirou. Procure a administração para receber uma nova.' };
  }

  (await cookies()).set(NOME_COOKIE, resultado.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60,
  });
  if (resultado.trocaObrigatoria) redirect('/entrar/nova-senha');
  const destino = String(dados.get('destino') ?? '');
  const ctx = { organizacaoId: process.env.MEUNIER_ORG_ID ?? '', usuarioId: resultado.usuarioId };
  redirect(destino ? destinoSeguro(destino) : await areaInicialDoContexto(ctx));
}

