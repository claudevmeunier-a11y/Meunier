import { notFound } from 'next/navigation';
import { lerMarca } from '@/src/servicos/marca';
import { obterPool } from '@/src/nucleo/pool';

export const dynamic = 'force-dynamic';

/** Logomarca do site (pública). */
export async function GET() {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) notFound();
  const marca = await lerMarca(obterPool(), organizacaoId);
  if (!marca) notFound();
  return new Response(new Uint8Array(marca.logo), {
    headers: { 'Content-Type': marca.logoTipo, 'Cache-Control': 'public, max-age=300' },
  });
}
