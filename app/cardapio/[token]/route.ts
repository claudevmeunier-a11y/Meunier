import { cardapioPdf, lerTokenCardapio } from '@/src/servicos/food_truck_cardapio';
import { obterPool } from '@/src/nucleo/pool';

export const dynamic = 'force-dynamic';

/** Cardápio em PDF do Food Truck (link público da Agenda Oficial). Só com token assinado; abre no navegador. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = lerTokenCardapio(decodeURIComponent(token));
  if (!t) return new Response('Não encontrado', { status: 404 });
  const pdf = await cardapioPdf(obterPool(), t.organizacaoId, t.usuarioId).catch(() => null);
  if (!pdf) return new Response('Cardápio não encontrado', { status: 404 });
  const nome = pdf.nome.replace(/[^\w.\- ]+/g, '_');
  return new Response(new Uint8Array(pdf.dados), { headers: {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${nome}"`,
    'Cache-Control': 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  } });
}
