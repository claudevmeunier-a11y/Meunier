import { notFound } from 'next/navigation';
import { lerFotoPerfil } from '@/src/identidade/foto_perfil';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';

/** Foto do perfil da conta logada. */
export async function GET() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const f = await lerFotoPerfil(obterPool(), sessao.ctx.usuarioId);
  if (!f) notFound();
  return new Response(new Uint8Array(f.dados), { headers: { 'Content-Type': f.tipo, 'Cache-Control': 'private, no-cache' } });
}
