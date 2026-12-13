import { notFound } from 'next/navigation';
import { lerRegrasEspaco } from '@/src/reservas/regras';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

export const dynamic = 'force-dynamic';

/** Abre o PDF de regras de uso do espaço para quem pode ver as reservas. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { id } = await params;
  try {
    const r = await lerRegrasEspaco(obterPool(), sessao.ctx, id);
    if (!r) notFound();
    return new Response(new Uint8Array(r.dados), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${r.nome.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) notFound();
    throw erro;
  }
}
