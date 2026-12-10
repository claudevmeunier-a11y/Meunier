import type pg from 'pg';

export type EventoAuditoria = {
  organizacaoId?: string | null;
  usuarioId?: string | null;
  acao: string;
  alvoTipo?: string;
  alvoId?: string;
  dados?: Record<string, unknown>;
};

/** Registra um evento na mesma transação da ação. Se a ação falhar, o registro também falha. */
export async function registrar(c: pg.PoolClient, e: EventoAuditoria): Promise<void> {
  await c.query(
    `INSERT INTO auditoria.eventos (organizacao_id, usuario_id, acao, alvo_tipo, alvo_id, dados)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [e.organizacaoId ?? null, e.usuarioId ?? null, e.acao, e.alvoTipo ?? null, e.alvoId ?? null, JSON.stringify(e.dados ?? {})],
  );
}
