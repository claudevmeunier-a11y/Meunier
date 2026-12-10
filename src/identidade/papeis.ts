import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db.js';
import { ErroValidacao } from '../nucleo/erros.js';
import { exigir, type Contexto } from '../autorizacao/permissoes.js';
import { registrar } from '../auditoria/registro.js';

/** Cria um papel customizado. Recusa combinações de permissões conflitantes. */
export async function criarPapel(
  pool: pg.Pool,
  ctx: Contexto,
  p: { codigo: string; nome: string; permissoes: string[] },
): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'papeis.gerenciar');

    const conflito = await c.query(
      'SELECT 1 FROM identidade.conflitos_permissao WHERE a = ANY($1::text[]) AND b = ANY($1::text[]) LIMIT 1',
      [p.permissoes],
    );
    if (conflito.rowCount) throw new ErroValidacao('Permissões conflitantes não podem estar no mesmo papel');

    const papelId = (
      await c.query(
        'INSERT INTO identidade.papeis (organizacao_id, codigo, nome) VALUES ($1, $2, $3) RETURNING id',
        [ctx.organizacaoId, p.codigo, p.nome],
      )
    ).rows[0].id as string;
    for (const permissao of p.permissoes) {
      await c.query(
        'INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao) VALUES ($1, $2, $3)',
        [ctx.organizacaoId, papelId, permissao],
      );
    }

    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'papel_criado',
      alvoTipo: 'papel',
      alvoId: papelId,
      dados: { codigo: p.codigo, permissoes: p.permissoes },
    });
    return papelId;
  });
}
