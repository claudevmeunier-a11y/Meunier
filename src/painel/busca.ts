import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';

export interface ResultadoBusca {
  grupo: 'Unidades' | 'Protocolos';
  titulo: string;
  detalhe: string;
  href: string;
}

const LIMITE = 10;

/** Escapa curingas do LIKE para buscar o texto literal. */
export function padraoLike(termo: string): string {
  return `%${termo.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

/**
 * Busca global do cabeçalho: unidades (identificador ou quadra) e protocolos de serviços online.
 * Cada grupo só é consultado se a conta tiver a permissão correspondente.
 */
export async function buscarAdministracao(pool: pg.Pool, ctx: Contexto, termo: string): Promise<ResultadoBusca[]> {
  const t = termo.trim();
  if (t.length < 2 || t.length > 60) return [];
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const permissoes = await permissoesEfetivas(c, ctx);
    const resultados: ResultadoBusca[] = [];
    const padrao = padraoLike(t);
    if (permissoes.has('cadastro.gerenciar') || permissoes.has('unidades.dados')) {
      const r = await c.query(
        `SELECT id, identificador, agrupamento FROM cadastro.unidades
          WHERE organizacao_id = $1 AND (identificador ILIKE $2 OR agrupamento ILIKE $2)
          ORDER BY identificador LIMIT ${LIMITE}`,
        [ctx.organizacaoId, padrao],
      );
      for (const l of r.rows) resultados.push({ grupo: 'Unidades', titulo: l.identificador, detalhe: l.agrupamento ?? 'Unidade', href: `/admin/unidades/${l.id}` });
    }
    if (permissoes.has('servicos.decidir')) {
      const r = await c.query(
        `(SELECT protocolo, 'Autorização de mudança' AS tipo, unidade_identificador AS unidade FROM servicos.autorizacoes_mudanca
           WHERE organizacao_id = $1 AND protocolo ILIKE $2)
         UNION ALL
         (SELECT s.protocolo, 'Comunicado de saída', u.identificador FROM servicos.comunicados_saida s
            JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
            JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
           WHERE s.organizacao_id = $1 AND s.protocolo ILIKE $2)
         ORDER BY protocolo DESC LIMIT ${LIMITE}`,
        [ctx.organizacaoId, padrao],
      );
      for (const l of r.rows) resultados.push({ grupo: 'Protocolos', titulo: l.protocolo, detalhe: `${l.tipo} · ${l.unidade}`, href: '/admin/servicos' });
    }
    return resultados;
  });
}
