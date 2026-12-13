import { notFound } from 'next/navigation';
import { baixarVersaoPublicada } from '@/src/biblioteca/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

export const dynamic = 'force-dynamic';

/** Abre um documento publicado da biblioteca para quem tem biblioteca.ver. */
export async function GET(_req: Request, { params }: { params: Promise<{ versaoId: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { versaoId } = await params;
  try {
    const r = await baixarVersaoPublicada(obterPool(), sessao.ctx, versaoId);
    if (!r) notFound();
    return new Response(new Uint8Array(r.dados), {
      headers: {
        'Content-Type': r.tipo,
        'Content-Disposition': `inline; filename="${r.nome.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) notFound();
    throw erro;
  }
}
