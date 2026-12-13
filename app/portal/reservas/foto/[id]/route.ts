import { notFound } from 'next/navigation';
import { lerFotoEspaco } from '@/src/reservas/foto';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

export const dynamic = 'force-dynamic';

/** Miniatura da área comum para quem pode ver as reservas. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { id } = await params;
  try {
    const f = await lerFotoEspaco(obterPool(), sessao.ctx, id);
    if (!f) notFound();
    return new Response(new Uint8Array(f.dados), {
      headers: { 'Content-Type': f.tipo, 'Cache-Control': 'private, max-age=300' },
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) notFound();
    throw erro;
  }
}
