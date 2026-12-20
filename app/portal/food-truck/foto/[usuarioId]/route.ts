import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';

export const dynamic = 'force-dynamic';

/** Foto dos fornecedores cadastrados, visível somente a usuários autorizados ao agendamento. */
export async function GET(_request: Request, { params }: { params: Promise<{ usuarioId: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { usuarioId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(usuarioId)) notFound();
  const pool = obterPool();
  const foto = await comOrganizacao(pool, sessao.ctx.organizacaoId, async (c) => {
    await exigir(c, sessao.ctx, 'food_truck.agendar');
    const r = await c.query(
      `SELECT u.foto_perfil, u.foto_perfil_tipo
         FROM servicos.fichas_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2 AND u.foto_perfil IS NOT NULL`,
      [sessao.ctx.organizacaoId, usuarioId],
    );
    return r.rows[0] as { foto_perfil: Buffer; foto_perfil_tipo: string } | undefined;
  });
  if (!foto || !['image/jpeg', 'image/png', 'image/webp'].includes(foto.foto_perfil_tipo)) notFound();
  return new Response(new Uint8Array(foto.foto_perfil), {
    headers: { 'Content-Type': foto.foto_perfil_tipo, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
