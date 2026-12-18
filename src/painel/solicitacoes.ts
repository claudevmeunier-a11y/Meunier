import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao } from '../nucleo/erros';
import { padraoLike } from './busca';

/** Lista administrativa das solicitações (serviços online), com filtros e paginação no banco. */

export const FILTROS = {
  abertas: 'Todas em aberto',
  minhas: 'Minhas',
  novas: 'Novas',
  em_analise: 'Em análise',
  vencidas: 'Prazo vencido',
  concluidas_hoje: 'Concluídas hoje',
  decididas: 'Decididas',
} as const;
export type Filtro = keyof typeof FILTROS;

export const TIPOS = {
  mudanca: 'Autorização de mudança', saida: 'Comunicado de saída',
  reclamacao: 'Reclamação', sugestao: 'Sugestão', manutencao: 'Pedido de manutenção', elogio: 'Elogio',
} as const;
/** Tipos que vêm das ocorrências registradas pelos moradores (exigem ocorrencias.administrar). */
export const TIPOS_OCORRENCIA_LISTA = ['reclamacao', 'sugestao', 'manutencao', 'elogio'] as const;
export const ehOcorrencia = (t: string) => (TIPOS_OCORRENCIA_LISTA as readonly string[]).includes(t);
/** Endereço do detalhe de cada linha. */
export const hrefSolicitacao = (s: { tipo: string; id: string }) => (ehOcorrencia(s.tipo) ? `/admin/servicos/ocorrencia/${s.id}` : `/admin/servicos/${s.tipo}/${s.id}`);
export type TipoSolicitacao = keyof typeof TIPOS;

export const POR_PAGINA = 20;

export interface LinhaSolicitacao {
  id: string;
  tipo: TipoSolicitacao;
  protocolo: string;
  unidade: string;
  abertaEm: string;
  prazo: string | null;
  situacao: 'nova' | 'em_analise' | 'aprovada' | 'recusada' | 'respondida';
}

export interface ConsultaSolicitacoes {
  filtro?: string;
  tipo?: string;
  termo?: string;
  pagina?: number;
}

export function filtroValido(v: string | undefined): Filtro {
  return v && Object.hasOwn(FILTROS, v) ? (v as Filtro) : 'abertas';
}

export function tipoValido(v: string | undefined): TipoSolicitacao | null {
  return v && Object.hasOwn(TIPOS, v) ? (v as TipoSolicitacao) : null;
}

// Linha unificada das origens. Situação derivada dos fatos, como no painel.
const BASE_SERVICOS = `
  SELECT a.id, 'mudanca'::text AS tipo, a.protocolo, a.unidade_identificador AS unidade, a.criado_em, a.decidido_em, a.responsavel_id,
         CASE WHEN a.estado = 'aprovada' THEN 'aprovada' WHEN a.estado = 'recusada' THEN 'recusada'
              WHEN a.verificado_em IS NOT NULL OR a.contato_confirmado_em IS NOT NULL OR EXISTS (
                SELECT 1 FROM servicos.historico_mudanca h WHERE h.organizacao_id = a.organizacao_id AND h.autorizacao_id = a.id
                   AND h.setor IN ('administradora','administracao','obras')) THEN 'em_analise'
              ELSE 'nova' END AS situacao,
         ((a.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + p.dias) AS prazo
    FROM servicos.autorizacoes_mudanca a
    LEFT JOIN servicos.prazos_solicitacao p ON p.organizacao_id = a.organizacao_id AND p.tipo = 'mudanca'
   WHERE a.organizacao_id = $1
  UNION ALL
  SELECT s.id, 'saida', s.protocolo, u.identificador, s.criado_em, s.decidido_em, s.responsavel_id,
         CASE WHEN s.estado = 'validado' THEN 'aprovada' WHEN s.estado = 'recusado' THEN 'recusada'
              WHEN s.responsavel_id IS NOT NULL OR EXISTS (SELECT 1 FROM servicos.historico_saida h
                WHERE h.organizacao_id = s.organizacao_id AND h.comunicado_id = s.id) THEN 'em_analise'
              ELSE 'nova' END,
         ((s.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + p.dias)
    FROM servicos.comunicados_saida s
    JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
    JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
    LEFT JOIN servicos.prazos_solicitacao p ON p.organizacao_id = s.organizacao_id AND p.tipo = 'saida'
   WHERE s.organizacao_id = $1`;

// Ocorrências dos moradores: unidade atual de quem registrou; sem prazo configurado.
const BASE_OCORRENCIAS = `
  SELECT o.id, o.tipo, o.protocolo,
         COALESCE((SELECT u.identificador FROM cadastro.vinculos v JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
                    WHERE v.organizacao_id = o.organizacao_id AND v.usuario_id = o.criado_por AND (v.fim IS NULL OR v.fim >= current_date)
                    ORDER BY v.inicio DESC LIMIT 1), '—'),
         o.criado_em, o.respondido_em, NULL::uuid,
         CASE o.estado WHEN 'respondido' THEN 'respondida' WHEN 'em_analise' THEN 'em_analise' ELSE 'nova' END,
         NULL::date
    FROM servicos.ocorrencias o
   WHERE o.organizacao_id = $1`;

const CONDICAO: Record<Filtro, string> = {
  abertas: `situacao IN ('nova','em_analise')`,
  minhas: `situacao IN ('nova','em_analise') AND responsavel_id = $5::uuid`,
  novas: `situacao = 'nova'`,
  em_analise: `situacao = 'em_analise'`,
  vencidas: `situacao IN ('nova','em_analise') AND prazo < $2::date`,
  concluidas_hoje: `situacao IN ('aprovada','recusada','respondida') AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date`,
  decididas: `situacao IN ('aprovada','recusada','respondida')`,
};

export async function listarSolicitacoes(
  pool: pg.Pool, ctx: Contexto, q: ConsultaSolicitacoes, hoje: string,
): Promise<{ itens: LinhaSolicitacao[]; total: number; pagina: number; filtro: Filtro; tipo: TipoSolicitacao | null }> {
  const filtro = filtroValido(q.filtro);
  const tipo = tipoValido(q.tipo);
  const termo = (q.termo ?? '').trim().slice(0, 60);
  const pagina = Math.max(1, Math.min(1000, Math.trunc(q.pagina ?? 1) || 1));
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const perm = await permissoesEfetivas(c, ctx);
    const partes = [perm.has('servicos.decidir') ? BASE_SERVICOS : null, perm.has('ocorrencias.administrar') ? BASE_OCORRENCIAS : null].filter(Boolean);
    if (!partes.length) throw new ErroAutorizacao('Sem permissão: exige servicos.decidir ou ocorrencias.administrar');
    const BASE = partes.join('\n  UNION ALL\n');
    const where = ['$2::date IS NOT NULL', '$5::uuid IS NOT NULL', CONDICAO[filtro], '($3::text IS NULL OR tipo = $3)', '($4::text IS NULL OR protocolo ILIKE $4::text OR unidade ILIKE $4::text)'].join(' AND ');
    // Abertas: vencidas primeiro, depois pelo prazo e pela mais antiga. Decididas: mais recentes primeiro.
    const ordem = filtro === 'decididas' || filtro === 'concluidas_hoje'
      ? 'decidido_em DESC'
      : 'CASE WHEN prazo IS NULL THEN 1 ELSE 0 END, prazo, criado_em';
    const params = [ctx.organizacaoId, hoje, tipo, termo.length >= 2 ? padraoLike(termo) : null, ctx.usuarioId];
    const r = await c.query(
      `WITH base AS (${BASE})
       SELECT id, tipo, protocolo, unidade, criado_em, situacao, to_char(prazo, 'YYYY-MM-DD') AS prazo, count(*) OVER ()::int AS total
         FROM base WHERE ${where} ORDER BY ${ordem} LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`,
      params,
    );
    let total = r.rows[0]?.total ?? 0;
    if (!r.rowCount && pagina > 1) {
      total = (await c.query(`WITH base AS (${BASE}) SELECT count(*)::int AS n FROM base WHERE ${where}`, params)).rows[0].n;
    }
    return {
      itens: r.rows.map((l) => ({ id: l.id, tipo: l.tipo, protocolo: l.protocolo, unidade: l.unidade, abertaEm: new Date(l.criado_em).toISOString(), prazo: l.prazo ?? null, situacao: l.situacao })),
      total, pagina, filtro, tipo,
    };
  });
}
