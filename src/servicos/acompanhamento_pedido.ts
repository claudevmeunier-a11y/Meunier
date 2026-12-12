import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { EntradaAcompanhamento } from './acompanhamento';

/**
 * Pedido de mudança da pessoa logada (identificado pelo e-mail da conta).
 * Exige a permissão de acompanhar o próprio pedido. Retorna null se não houver pedido.
 */
export async function meuPedidoMudanca(
  pool: pg.Pool,
  ctx: Contexto,
  email: string,
): Promise<EntradaAcompanhamento & { protocolo: string } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'mudanca.acompanhar');
    const r = await c.query(
      `SELECT a.protocolo, a.estado, a.email_verificado_em IS NOT NULL AS "emailVerificado",
              (SELECT count(*)::int FROM servicos.documentos_mudanca d
                WHERE d.organizacao_id = a.organizacao_id AND d.autorizacao_id = a.id) AS "documentosEnviados"
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND lower(a.email) = lower($2)
        ORDER BY a.criado_em DESC
        LIMIT 1`,
      [ctx.organizacaoId, email],
    );
    const linha = r.rows[0];
    if (!linha) return null;
    return {
      protocolo: linha.protocolo,
      estado: linha.estado,
      emailVerificado: linha.emailVerificado,
      documentosEnviados: linha.documentosEnviados,
    };
  });
}
