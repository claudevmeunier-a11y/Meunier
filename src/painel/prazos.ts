import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';

/** Prazos de atendimento por tipo de solicitação (dias corridos desde a abertura). */
export const TIPOS_PRAZO = { mudanca: 'Autorização de mudança', saida: 'Comunicado de saída' } as const;
export type TipoPrazo = keyof typeof TIPOS_PRAZO;

export type Prazos = Record<TipoPrazo, number | null>;

export function ehTipoPrazo(v: string): v is TipoPrazo {
  return Object.hasOwn(TIPOS_PRAZO, v);
}

/** Leitura dos prazos: quem decide os serviços ou quem configura o sistema. */
export async function listarPrazos(pool: pg.Pool, ctx: Contexto): Promise<Prazos> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    if (!p.has('sistema.configurar') && !p.has('servicos.decidir')) throw new ErroAutorizacao('Sem permissão: prazos');
    const r = await c.query(`SELECT tipo, dias FROM servicos.prazos_solicitacao WHERE organizacao_id = $1`, [ctx.organizacaoId]);
    const prazos: Prazos = { mudanca: null, saida: null };
    for (const l of r.rows) { const tipo = String(l.tipo); if (ehTipoPrazo(tipo)) prazos[tipo] = Number(l.dias); }
    return prazos;
  });
}

/** Define (ou remove, com null) o prazo de um tipo. Só o Gestor do Sistema. Registra em auditoria na mesma transação. */
export async function definirPrazo(pool: pg.Pool, ctx: Contexto, tipo: string, dias: number | null): Promise<void> {
  if (!ehTipoPrazo(tipo)) throw new ErroValidacao('Tipo de solicitação inválido.');
  if (dias !== null && (!Number.isInteger(dias) || dias < 1 || dias > 180)) throw new ErroValidacao('O prazo deve ser de 1 a 180 dias.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    const antes = await c.query(`SELECT dias FROM servicos.prazos_solicitacao WHERE organizacao_id = $1 AND tipo = $2`, [ctx.organizacaoId, tipo]);
    const anterior: number | null = antes.rows[0]?.dias ?? null;
    if (anterior === dias) return;
    if (dias === null) {
      await c.query(`DELETE FROM servicos.prazos_solicitacao WHERE organizacao_id = $1 AND tipo = $2`, [ctx.organizacaoId, tipo]);
    } else {
      await c.query(
        `INSERT INTO servicos.prazos_solicitacao (organizacao_id, tipo, dias, atualizado_por) VALUES ($1, $2, $3, $4)
         ON CONFLICT (organizacao_id, tipo) DO UPDATE SET dias = EXCLUDED.dias, atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
        [ctx.organizacaoId, tipo, dias, ctx.usuarioId],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'prazo_solicitacao_definido', alvoTipo: 'prazo_solicitacao', dados: { tipo, anterior, novo: dias } });
  });
}
