import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { somarDias } from './datas';

/**
 * Painel da Administração: indicadores e fila de atendimento dos serviços online
 * (autorização de mudança e comunicado de saída), lidos da mesma fonte usada pelo Portal do Morador.
 */

export type SituacaoPrazo = 'vencido' | 'hoje' | 'amanha' | 'futuro' | 'sem_prazo';

export interface ItemFila {
  id: string;
  tipo: 'mudanca' | 'saida';
  titulo: string;
  protocolo: string;
  unidade: string;
  criadaEm: string;
  /** Prazo cadastrado pelo gestor (AAAA-MM-DD). Ainda não há cadastro de prazos: sempre null. */
  prazo: string | null;
}

export interface Indicadores {
  novas: number;
  emAnalise: number;
  /** null enquanto não houver prazos cadastrados pelo gestor. */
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
      `SELECT a.id, a.protocolo, a.unidade_identificador AS unidade, a.criado_em AS "criadaEm",
              (a.verificado_em IS NOT NULL OR a.contato_confirmado_em IS NOT NULL OR EXISTS (
                 SELECT 1 FROM servicos.historico_mudanca h
                  WHERE h.organizacao_id = a.organizacao_id AND h.autorizacao_id = a.id
                    AND h.setor IN ('administradora','administracao','obras'))) AS "emAnalise"
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND a.estado = 'aberta'`,
      [ctx.organizacaoId],
    );
    const saidas = await c.query(
      `SELECT s.id, s.protocolo, u.identificador AS unidade, s.criado_em AS "criadaEm"
         FROM servicos.comunicados_saida s
         JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        WHERE s.organizacao_id = $1 AND s.estado = 'aguardando_validacao'`,
      [ctx.organizacaoId],
    );
    const concluidas = await c.query(
      `SELECT (SELECT count(*) FROM servicos.autorizacoes_mudanca
                WHERE organizacao_id = $1 AND estado <> 'aberta' AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date)
            + (SELECT count(*) FROM servicos.comunicados_saida
                WHERE organizacao_id = $1 AND estado <> 'aguardando_validacao' AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date = $2::date)
              AS total`,
      [ctx.organizacaoId, hoje],
    );
    const itens: ItemFila[] = [
      ...mudancas.rows.map((l) => ({ id: l.id, tipo: 'mudanca' as const, titulo: 'Autorização de mudança', protocolo: l.protocolo, unidade: l.unidade, criadaEm: new Date(l.criadaEm).toISOString(), prazo: null })),
      ...saidas.rows.map((l) => ({ id: l.id, tipo: 'saida' as const, titulo: 'Comunicado de saída', protocolo: l.protocolo, unidade: l.unidade, criadaEm: new Date(l.criadaEm).toISOString(), prazo: null })),
    ];
    const emAnalise = mudancas.rows.filter((l) => l.emAnalise).length;
    return {
      indicadores: {
        novas: itens.length - emAnalise,
        emAnalise,
        prazoVencido: null,
        concluidasHoje: Number(concluidas.rows[0].total),
      },
      fila: ordenarFila(itens, hoje).slice(0, ITENS_FILA_PAINEL),
      totalAbertas: itens.length,
    };
  });
}
