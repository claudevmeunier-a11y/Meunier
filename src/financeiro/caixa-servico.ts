import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { historicoSemPessoa, montarCaixa, type Caixa, type LancamentoCaixa } from './caixa';

/** O movimento de caixa é do financeiro: só quem tem caixa.ver enxerga. */

export type LinhaImportada = LancamentoCaixa & {
  numero: string;
  contaContabil: string;
  contaPlano: string;
  historico: string;
  nota: string;
  parcela: string;
};

/** Grava o movimento vindo do relatório da administradora. Reimportar não duplica. */
export async function importarCaixa(
  pool: pg.Pool,
  ctx: Contexto,
  linhas: LinhaImportada[],
): Promise<{ gravados: number; repetidos: number }> {
  for (const l of linhas) {
    if (l.debito > 0 && l.credito > 0) {
      throw new ErroValidacao(`lançamento ${l.numero} tem débito e crédito ao mesmo tempo`);
    }
    if (l.debito === 0 && l.credito === 0) {
      throw new ErroValidacao(`lançamento ${l.numero} não tem valor`);
    }
  }
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'caixa.importar');
    let gravados = 0;
    for (const l of linhas) {
      const r = await c.query(
        `INSERT INTO servicos.caixa_lancamentos
           (organizacao_id, numero, data, conta_contabil, conta_plano, situacao,
            debito, credito, historico, nota, parcela, importado_por)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT DO NOTHING`,
        [
          ctx.organizacaoId, l.numero, l.data, l.contaContabil, l.contaPlano, l.situacao,
          l.debito, l.credito, historicoSemPessoa(l.historico), l.nota, l.parcela, ctx.usuarioId ?? null,
        ],
      );
      gravados += r.rowCount ?? 0;
    }
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'caixa_importado',
      alvoTipo: 'caixa',
      dados: { recebidos: linhas.length, gravados },
    });
    return { gravados, repetidos: linhas.length - gravados };
  });
}

/** Registra o saldo com que a conta abriu o exercício. */
export async function definirAbertura(
  pool: pg.Pool,
  ctx: Contexto,
  { contaContabil, exercicio, saldo }: { contaContabil: string; exercicio: number; saldo: number },
): Promise<void> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'caixa.importar');
    await c.query(
      `INSERT INTO servicos.caixa_aberturas (organizacao_id, conta_contabil, exercicio, saldo)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (organizacao_id, conta_contabil, exercicio) DO UPDATE SET saldo = EXCLUDED.saldo`,
      [ctx.organizacaoId, contaContabil, exercicio, saldo],
    );
  });
}

/**
 * Movimento de uma conta no exercício. A conta corrente é a que importa para a
 * pergunta do caixa; as aplicações têm leitura própria.
 */
export async function carregarCaixa(
  pool: pg.Pool,
  ctx: Contexto,
  { exercicio, contaContabil = '1000' }: { exercicio: number; contaContabil?: string },
): Promise<Caixa | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'caixa.ver');
    const lanc = await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, situacao, debito, credito
         FROM servicos.caixa_lancamentos
        WHERE organizacao_id = $1 AND conta_contabil = $2
          AND data >= make_date($3, 1, 1) AND data <= make_date($3, 12, 31)
        ORDER BY data`,
      [ctx.organizacaoId, contaContabil, exercicio],
    );
    if (lanc.rowCount === 0) return null;
    const ab = await c.query(
      `SELECT saldo FROM servicos.caixa_aberturas
        WHERE organizacao_id = $1 AND conta_contabil = $2 AND exercicio = $3`,
      [ctx.organizacaoId, contaContabil, exercicio],
    );
    const abertura = ab.rowCount ? Number(ab.rows[0].saldo) : 0;
    const linhas: LancamentoCaixa[] = lanc.rows.map((l) => ({
      data: l.data as string,
      situacao: l.situacao as LancamentoCaixa['situacao'],
      debito: Number(l.debito),
      credito: Number(l.credito),
    }));
    return montarCaixa(linhas, abertura);
  });
}
