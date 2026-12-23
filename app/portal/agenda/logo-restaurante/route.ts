import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';

/** Foto de perfil da conta do Restaurante (usada como logomarca nos eventos do restaurante). Exige agenda.ver. */
export async function GET() {
  const sessao = await sessaoBase();
  if (!sessao) return new Response(null, { status: 401 });
  const foto = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, async (c) => {
    await exigir(c, sessao.ctx, 'agenda.ver');
    return (await c.query(
      `SELECT u.foto_perfil, u.foto_perfil_tipo FROM identidade.participacoes pa
         JOIN identidade.participacao_papeis pp ON pp.organizacao_id = pa.organizacao_id AND pp.participacao_id = pa.id
         JOIN identidade.papeis p ON p.id = pp.papel_id AND p.codigo = 'restaurante'
         JOIN identidade.usuarios u ON u.id = pa.usuario_id
        WHERE pa.organizacao_id = $1 AND pa.ativo AND u.foto_perfil IS NOT NULL
        ORDER BY pa.criado_em LIMIT 1`, [sessao.ctx.organizacaoId])).rows[0] as { foto_perfil: Buffer; foto_perfil_tipo: string } | undefined;
  }).catch(() => undefined);
  if (!foto) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(foto.foto_perfil), { headers: { 'Content-Type': foto.foto_perfil_tipo, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
