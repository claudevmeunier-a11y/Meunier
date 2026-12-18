import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { ROTULOS_TIPO, type TipoOcorrencia } from '../ocorrencias/servico';
import { somarDias } from './datas';

/**
 * Painel da Administração: indicadores e fila de atendimento dos serviços online
 * (autorização de mudança e comunicado de saída), lidos da mesma fonte usada pelo Portal do Morador.
 */

export type SituacaoPrazo = 'vencido' | 'hoje' | 'amanha' | 'futuro' | 'sem_prazo';

export interface ItemFila {
  id: string;
  tipo: 'mudanca' | 'saida' | 'ocorrencia';
  titulo: string;
  protocolo: string;
  unidade: string;
  criadaEm: string;
  /** Abertura + prazo do tipo cadastrado pelo gestor (AAAA-MM-DD); null sem prazo cadastrado. */
  prazo: string | null;
}

export interface Indicadores {
  novas: number;
  emAnalise: number;
  /** null quando nenhum prazo estiver cadastrado pelo gestor. */
  prazoVencido: number | null;
  concluidasHoje: number;
}

export interface PainelAdministrativo {
  indicadores: Indicadores;
  fila: ItemFila[];
  totalAbertas: number;
}

export const ITENS_FILA_PAINEL = 5;

export function situacaoPrazo(prazo: string | null, hoje: string): SituacaoPrazo {
  if (!prazo) return 'sem_prazo';
  if (prazo < hoje) return 'vencido';
  if (prazo === hoje) return 'hoje';
  if (prazo === somarDias(hoje, 1)) return 'amanha';
  return 'futuro';
}

const ORDEM: Record<SituacaoPrazo, number> = { vencido: 0, hoje: 1, amanha: 2, futuro: 3, sem_prazo: 4 };

/** Vencidas, hoje, amanhã, futuras e sem prazo; dentro do grupo, pelo prazo e depois pela mais antiga. */
export function ordenarFila(itens: ItemFila[], hoje: string): ItemFila[] {
  return [...itens].sort((a, b) =>
    ORDEM[situacaoPrazo(a.prazo, hoje)] - ORDEM[situacaoPrazo(b.prazo, hoje)]
    || (a.prazo ?? '').localeCompare(b.prazo ?? '')
    || a.criadaEm.localeCompare(b.criadaEm));
}

/** Indicadores e as solicitações prioritárias. Exige servicos.decidir no servidor. */
export async function painelAdministrativo(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<PainelAdministrativo> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    // Em análise: a administração já movimentou o processo (contato confirmado, verificação ou registro de setor interno).
    const mudancas = await c.query(
      `SELECT a.id, a.protocolo, a.unidade_identificador AS unidade, a.criado_em AS "criadaEm", to_char(((a.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + p.dias), 'YYYY-MM-DD') AS prazo,
              (a.verificado_em IS NOT NULL OR a.contato_confirmado_em IS NOT NULL OR EXISTS (
                 SELECT 1 FROM servicos.historico_mudanca h
                  WHERE h.organizacao_id = a.organizacao_id AND h.autorizacao_id = a.id
                    AND h.setor IN ('administradora','administracao','obras'))) AS "emAnalise"
         FROM servicos.autorizacoes_mudanca a
         LEFT JOIN servicos.prazos_solicitacao p ON p.organizacao_id = a.organizacao_id AND p.tipo = 'mudanca'
        WHERE a.organizacao_id = $1 AND a.estado = 'aberta'`,
      [ctx.organizacaoId],
    );
    const saidas = await c.query(
      `SELECT s.id, s.protocolo, u.identificador AS unidade, s.criado_em AS "criadaEm",
              (s.responsavel_id IS NOT NULL OR EXISTS (SELECT 1 FROM servicos.historico_saida h
                 WHERE h.organizacao_id = s.organizacao_id AND h.comunicado_id = s.id)) AS "emAnalise", to_char(((s.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + p.dias), 'YYYY-MM-DD') AS prazo
         FROM servicos.comunicados_saida s
         JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
         LEFT JOIN servicos.prazos_solicitacao p ON p.organizacao_id = s.organizacao_id AND p.tipo = 'saida'
        WHERE s.organizacao_id = $1 AND s.estado = 'aguardando_validacao'`,
      [ctx.organizacaoId],
    );
    // Ocorrências dos moradores entram no painel para quem as responde.
    const ocorrencias = (await permissoesEfetivas(c, ctx)).has('ocorrencias.administrar')
      ? await c.query(
        `SELECT o.id, o.protocolo, o.tipo, o.criado_em AS "criadaEm", o.estado = 'em_analise' AS "emAnalise",
                COALESCE((SELECT u.identificador FROM cadastro.vinculos v JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
                           WHERE v.organizacao_id = o.organizacao_id AND v.usuario_id = o.criado_por AND (v.fim IS NULL OR v.fim >= current_date)
                           ORDER BY v.inicio DESC LIMIT 1), '—') AS unidade
           FROM servicos.ocorrencias o WHERE o.organizacao_id = $1 AND o.estado <> 'respondido'`,
        [ctx.organizacaoId],
      )
      : { rows: [] as Record<string, unknown>[] };
    const respondidasHoje = (await permissoesEfetivas(c, ctx)).has('ocorrencias.administrar')
      ? Number((await c.query(`SELECT count(*)::int AS n FROM servicos.ocorrencias WHERE organizacao_id = $1 AND estado = 'respondido' AND (respondido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date`, [ctx.organizacaoId, hoje])).rows[0].n)
      : 0;
    const comPrazo = await c.query(`SELECT count(*)::int AS n FROM servicos.prazos_solicitacao WHERE organizacao_id = $1`, [ctx.organizacaoId]);
    const concluidas = await c.query(
      `SELECT (SELECT count(*) FROM servicos.autorizacoes_mudanca
                WHERE organizacao_id = $1 AND estado <> 'aberta' AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date)
            + (SELECT count(*) FROM servicos.comunicados_saida
                WHERE organizacao_id = $1 AND estado <> 'aguardando_validacao' AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date)
              AS total`,
      [ctx.organizacaoId, hoje],
    );
    const itens: ItemFila[] = [
      ...mudancas.rows.map((l) => ({ id: l.id, tipo: 'mudanca' as const, titulo: 'Autorização de mudança', protocolo: l.protocolo, unidade: l.unidade, criadaEm: new Date(l.criadaEm).toISOString(), prazo: (l.prazo as string | null) ?? null })),
      ...saidas.rows.map((l) => ({ id: l.id, tipo: 'saida' as const, titulo: 'Comunicado de saída', protocolo: l.protocolo, unidade: l.unidade, criadaEm: new Date(l.criadaEm).toISOString(), prazo: (l.prazo as string | null) ?? null })),
      ...ocorrencias.rows.map((l) => ({ id: l.id as string, tipo: 'ocorrencia' as const, titulo: ROTULOS_TIPO[l.tipo as TipoOcorrencia], protocolo: l.protocolo as string, unidade: l.unidade as string, criadaEm: new Date(l.criadaEm as string).toISOString(), prazo: null })),
    ];
    const emAnalise = mudancas.rows.filter((l) => l.emAnalise).length + saidas.rows.filter((l) => l.emAnalise).length + ocorrencias.rows.filter((l) => l.emAnalise).length;
    return {
      indicadores: {
        novas: itens.length - emAnalise,
        emAnalise,
        prazoVencido: comPrazo.rows[0].n > 0 ? itens.filter((i) => situacaoPrazo(i.prazo, hoje) === 'vencido').length : null,
        concluidasHoje: Number(concluidas.rows[0].total) + respondidasHoje,
      },
      fila: ordenarFila(itens, hoje).slice(0, ITENS_FILA_PAINEL),
      totalAbertas: itens.length,
    };
  });
}
