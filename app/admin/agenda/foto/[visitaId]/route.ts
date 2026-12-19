import { fotoVisitaAgenda } from '@/src/servicos/food_truck_central';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, { params }: { params: Promise<{ visitaId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { visitaId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitaId)) return new Response(null, { status: 404 });
  const foto = await fotoVisitaAgenda(obterPool(), ctx, visitaId).catch(() => null);
  if (!foto) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(foto.dados), { headers: { 'Content-Type': foto.tipo, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
