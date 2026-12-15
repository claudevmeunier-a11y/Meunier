import { NextResponse } from 'next/server';
import { sessaoAdministrativa } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { buscarAdministracao } from '@/src/painel/busca';

export const dynamic = 'force-dynamic';

/** Sugestões da busca global do cabeçalho. Respeita sessão, organização e permissões (no serviço). Nunca fica em cache. */
export async function GET(req: Request): Promise<Response> {
  const sessao = await sessaoAdministrativa();
  if (!sessao) return NextResponse.json({ erro: 'Sessão expirada' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const termo = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  const resultados = termo.length >= 2 ? await buscarAdministracao(obterPool(), sessao.ctx, termo) : [];
  return NextResponse.json({ resultados: resultados.slice(0, 15) }, { headers: { 'Cache-Control': 'no-store' } });
}
