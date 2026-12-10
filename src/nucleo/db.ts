import pg from 'pg';

export function criarPool(url: string): pg.Pool {
  return new pg.Pool({ connectionString: url, max: 10 });
}

/**
 * Transação com escopo opcional de organização. O escopo é definido com set_config(..., true),
 * ou seja, vale só para esta transação, e o Postgres aplica o RLS a partir dele.
 */
export async function transacao<T>(
  pool: pg.Pool,
  fn: (c: pg.PoolClient) => Promise<T>,
  organizacaoId?: string,
): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    if (organizacaoId) {
      await c.query("SELECT set_config('app.organization_id', $1, true)", [organizacaoId]);
    }
    const resultado = await fn(c);
    await c.query('COMMIT');
    return resultado;
  } catch (erro) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw erro;
  } finally {
    c.release();
  }
}

export const comOrganizacao = <T>(
  pool: pg.Pool,
  organizacaoId: string,
  fn: (c: pg.PoolClient) => Promise<T>,
): Promise<T> => transacao(pool, fn, organizacaoId);
