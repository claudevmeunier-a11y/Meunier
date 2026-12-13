import { notFound } from 'next/navigation';
import { lerRegulamento } from '@/src/servicos/regulamentos';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

export const dynamic = 'force-dynamic';

/** Abre o PDF do regulamento para quem tem acesso à área. */
export async function GET(_req: Request, { params }: { params: Promise<{ chave: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { chave } = await params;
  try {
    const r = await lerRegulamento(obterPool(), sessao.ctx, chave);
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
