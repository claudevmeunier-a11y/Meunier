import { imagemEventoAgenda } from '@/src/painel/agenda';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  const foto = await imagemEventoAgenda(obterPool(), ctx, id).catch(() => null);
  if (!foto) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(foto.dados), { headers: { 'Content-Type': foto.tipo, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
