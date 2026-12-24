import type pg from 'pg';
import { ErroAutorizacao } from '../nucleo/erros';

export type Contexto = { organizacaoId: string; usuarioId: string };

/**
 * Permissões efetivas do usuário na organização. Uma permissão de módulo só vale
 * se o módulo estiver ativo (habilitado, licenciado e com dependências ativas).
 * Papel com mandato só vale dentro da vigência: fora dela, nada é revogado à mão,
 * a permissão simplesmente deixa de existir no próximo acesso.
 * Esta checagem é feita no servidor, nunca apenas na interface.
 */
export async function permissoesEfetivas(c: pg.PoolClient, ctx: Contexto): Promise<Set<string>> {
  const r = await c.query(
    `SELECT DISTINCT pp.permissao
       FROM identidade.participacoes pa
       JOIN identidade.participacao_papeis_vigentes pr
         ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
       JOIN identidade.papel_permissoes pp
         ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
       JOIN identidade.permissoes p ON p.codigo = pp.permissao
      WHERE pa.organizacao_id = $1 AND pa.usuario_id = $2 AND pa.ativo
        AND (p.modulo IS NULL OR plataforma.modulo_ativo($1, p.modulo))`,
    [ctx.organizacaoId, ctx.usuarioId],
  );
  return new Set(r.rows.map((linha) => linha.permissao as string));
}

export async function exigir(c: pg.PoolClient, ctx: Contexto, permissao: string): Promise<void> {
  if (!(await permissoesEfetivas(c, ctx)).has(permissao)) {
    throw new ErroAutorizacao(`Sem permissão: ${permissao}`);
  }
}
