import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { EntradaAcompanhamento } from './acompanhamento';

/** Mensagem da administração visível ao solicitante. Observações internas nunca entram aqui. */
export interface MensagemAdministracao {
  em: string;
  tipo: 'complementacao' | 'observacao';
  texto: string;
  resolvida: boolean;
}

/**
 * Pedido de mudança da pessoa logada (identificado pelo e-mail da conta).
 * Exige a permissão de acompanhar o próprio pedido. Retorna null se não houver pedido.
 */
export async function meuPedidoMudanca(
  pool: pg.Pool,
  ctx: Contexto,
  email: string,
): Promise<EntradaAcompanhamento & { protocolo: string; mensagens: MensagemAdministracao[] } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'mudanca.acompanhar');
    const r = await c.query(
      `SELECT a.id, a.protocolo, a.estado, a.email_verificado_em IS NOT NULL AS "emailVerificado",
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
    const pend = await c.query(
      `SELECT criada_em AS em, descricao, resolvida_em IS NOT NULL AS resolvida FROM servicos.pendencias_mudanca
        WHERE organizacao_id = $1 AND autorizacao_id = $2`,
      [ctx.organizacaoId, linha.id],
    );
    // Só a coluna pública; a observação interna não é lida.
    const obs = await c.query(
      `SELECT criado_em AS em, observacao_publica FROM servicos.historico_mudanca
        WHERE organizacao_id = $1 AND autorizacao_id = $2 AND acao = 'Observação registrada' AND observacao_publica IS NOT NULL`,
      [ctx.organizacaoId, linha.id],
    );
    const mensagens: MensagemAdministracao[] = [
      ...pend.rows.map((l) => ({ em: new Date(l.em).toISOString(), tipo: 'complementacao' as const, texto: l.descricao as string, resolvida: Boolean(l.resolvida) })),
      ...obs.rows.map((l) => ({ em: new Date(l.em).toISOString(), tipo: 'observacao' as const, texto: l.observacao_publica as string, resolvida: false })),
    ].sort((x, y) => y.em.localeCompare(x.em));
    const par = await c.query(
      `SELECT DISTINCT ON (setor) setor, resultado FROM servicos.pareceres_mudanca
        WHERE organizacao_id = $1 AND autorizacao_id = $2 ORDER BY setor, criado_em DESC`,
      [ctx.organizacaoId, linha.id],
    );
    return {
      pareceres: Object.fromEntries(par.rows.map((l) => [l.setor, l.resultado])),
      mensagens,
      protocolo: linha.protocolo,
      estado: linha.estado,
      emailVerificado: linha.emailVerificado,
      documentosEnviados: linha.documentosEnviados,
    };
  });
}
