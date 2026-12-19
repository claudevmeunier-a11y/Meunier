import { fotoDaVisita, lerTokenFoto } from '@/src/servicos/food_truck_link_email';
import { obterPool } from '@/src/nucleo/pool';

export const dynamic = 'force-dynamic';

/** Logomarca do fornecedor no e-mail do lembrete. Só com token assinado de foto (não permite ações). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = lerTokenFoto(decodeURIComponent(token));
  if (!t) return new Response('Não encontrado', { status: 404 });
  const foto = await fotoDaVisita(obterPool(), t.organizacaoId, t.agendamentoId).catch(() => null);
  if (!foto) return new Response('Não encontrado', { status: 404 });
  return new Response(new Uint8Array(foto.dados), { headers: { 'Content-Type': foto.tipo, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
}
