import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';

/** Situação exibida ao morador. "cancelada" é prevista na tela, mas o banco ainda não tem esse estado. */
export type SituacaoSolicitacao = 'analise' | 'pendencia' | 'concluida' | 'recusada' | 'cancelada';

export interface SolicitacaoMorador {
  protocolo: string;
  tipo: 'Autorização de mudança';
  criadaEm: string;
  situacao: SituacaoSolicitacao;
  autorizacaoId: string;
}

export const POR_PAGINA = 10;

export function situacaoDe(estado: string, pendenciasAbertas: number): SituacaoSolicitacao {
  if (estado === 'aprovada') return 'concluida';
  if (estado === 'recusada') return 'recusada';
  return pendenciasAbertas > 0 ? 'pendencia' : 'analise';
}

/** Solicitações da pessoa logada (pela conta), mais recentes primeiro. Só serviços já implementados. */
export async function minhasSolicitacoes(
  pool: pg.Pool,
  ctx: Contexto,
  email: string,
  filtro: SituacaoSolicitacao | null,
  pagina: number,
): Promise<{ itens: SolicitacaoMorador[]; total: number }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'mudanca.acompanhar');
    const r = await c.query(
      `SELECT a.id, a.protocolo, a.estado, a.criado_em AS "criadaEm",
              (SELECT count(*)::int FROM servicos.pendencias_mudanca p
                WHERE p.organizacao_id = a.organizacao_id AND p.autorizacao_id = a.id AND p.resolvida_em IS NULL) AS pendencias
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND lower(a.email) = lower($2)
        ORDER BY a.criado_em DESC`,
      [ctx.organizacaoId, email],
    );
    const todas: SolicitacaoMorador[] = r.rows.map((l) => ({
      protocolo: l.protocolo,
      tipo: 'Autorização de mudança',
      criadaEm: new Date(l.criadaEm).toISOString(),
      situacao: situacaoDe(l.estado, l.pendencias),
      autorizacaoId: l.id,
    }));
    const filtradas = filtro ? todas.filter((s) => s.situacao === filtro) : todas;
    const inicio = (pagina - 1) * POR_PAGINA;
    return { itens: filtradas.slice(inicio, inicio + POR_PAGINA), total: filtradas.length };
  });
}
