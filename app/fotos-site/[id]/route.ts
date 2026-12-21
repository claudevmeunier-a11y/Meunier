import { imagemPublicada } from '@/src/conteudo/servico';
import { obterPool } from '@/src/nucleo/pool';

export const dynamic = 'force-dynamic';

/** Apenas imagens explicitamente publicadas no CMS da organização do site. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = process.env.MEUNIER_ORG_ID;
  if (!org || !process.env.DATABASE_URL || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
  const foto = await imagemPublicada(obterPool(), org, id);
  if (!foto || !['image/jpeg', 'image/png', 'image/webp'].includes(foto.tipo)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(foto.dados), { headers: {
    'Content-Type': foto.tipo, 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff',
  } });
}
