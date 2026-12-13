import type pg from 'pg';

export type Funcionalidade = {
  codigo: string;
  titulo: string;
  descricao: string | null;
  icone: string;
  href: string;
  grupo: 'Portal' | 'Administração';
  permissao: string | null;
};

/** Funcionalidades ativas que a conta pode ver, na ordem do catálogo. Sem permissão exigida = visível a qualquer conta logada. */
export async function funcionalidadesDaConta(pool: pg.Pool, permissoes: ReadonlySet<string>): Promise<Funcionalidade[]> {
  const r = await pool.query(
    'SELECT codigo, titulo, descricao, icone, href, grupo, permissao FROM identidade.funcionalidades WHERE ativo ORDER BY ordem, codigo',
  );
  return (r.rows as Funcionalidade[]).filter((f) => !f.permissao || permissoes.has(f.permissao));
}
