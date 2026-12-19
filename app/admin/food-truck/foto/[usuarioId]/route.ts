import { fotoFornecedor } from '@/src/servicos/food_truck_central';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f-]{36}$/i;

/** Foto de perfil do fornecedor de Food Truck, para a Central. Exige food_truck.gerenciar (validado no serviço). */
export async function GET(_req: Request, { params }: { params: Promise<{ usuarioId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { usuarioId } = await params;
  if (!UUID.test(usuarioId)) return new Response('Não encontrado', { status: 404 });
  const foto = await fotoFornecedor(obterPool(), ctx, usuarioId).catch(() => null);
  if (!foto) return new Response('Não encontrado', { status: 404 });
  return new Response(new Uint8Array(foto.dados), { headers: { 'Content-Type': foto.tipo, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
