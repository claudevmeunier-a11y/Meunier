import type pg from 'pg';
import { comOrganizacao } from '../../nucleo/db';
import { registrar } from '../../auditoria/registro';
import { coresDaOrganizacao, corFoodTruckDe, PALETA_GOOGLE } from './cores';

/**
 * Correção retroativa das cores dos eventos já publicados pela integração.
 * Usa só o vínculo do banco (agendamento → evento_id); nunca classifica pelo título e nunca toca em eventos sem vínculo.
 * Altera exclusivamente o colorId (events.patch), sem recriar nem excluir eventos.
 */
export type Origem = 'food_truck' | 'restaurante' | 'associacao';
export type ItemCorrecao = {
  referencia: string; // id interno do agendamento
  eventoId: string;
  calendarId: string;
  origem: Origem;
  data: string;
  estado: string;
  nome: string;
  categoria: string | null;
  corEsperada: string | null;
  pendencia: string | null;
};

export type GoogleCores = {
  obter: (calendarId: string, eventoId: string) => Promise<{ colorId: string | null } | null>;
  alterar: (calendarId: string, eventoId: string, colorId: string | null) => Promise<void>;
};

export type SituacaoItem = 'correta' | 'corrigir' | 'nao_encontrado' | 'pendente';
export type LinhaRelatorio = ItemCorrecao & { corAtual: string | null; situacao: SituacaoItem; resultado?: 'corrigido' | 'falha'; erro?: string };

/** Levanta os eventos vinculados no banco. A cor do Food Truck vem da categoria cadastrada na ficha, não da vaga. */
export async function levantarEventosVinculados(pool: pg.Pool, organizacaoId: string, calendarId: string): Promise<ItemCorrecao[]> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const cores = await coresDaOrganizacao(c);
    const r = await c.query(
      `SELECT a.id, a.evento_id, to_char(a.data, 'YYYY-MM-DD') AS data, a.estado, a.nome, f.tipo_comida
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
        WHERE a.evento_id IS NOT NULL
        ORDER BY a.data, a.criado_em`,
    );
    return r.rows.map((l) => {
      const cat = (l.tipo_comida as string | null) ?? null;
      const valida = cat === 'salgado' || cat === 'doce' || cat === 'livre';
      return {
        referencia: l.id as string, eventoId: l.evento_id as string, calendarId, origem: 'food_truck' as const,
        data: l.data as string, estado: l.estado as string, nome: l.nome as string, categoria: cat,
        corEsperada: valida ? corFoodTruckDe(cores, cat) : null,
        pendencia: valida ? null : 'Categoria cadastrada do fornecedor não identificada (ficha ausente).',
      };
    });
    // Restaurante e Associação ainda não publicam na Agenda Oficial: não há eventos vinculados a corrigir.
  });
}

/** Simulação (dry run): consulta cada evento e classifica, sem alterar nada. */
export async function simularCorrecao(itens: ItemCorrecao[], google: GoogleCores): Promise<LinhaRelatorio[]> {
  const linhas: LinhaRelatorio[] = [];
  for (const it of itens) {
    const ev = await comTentativas(() => google.obter(it.calendarId, it.eventoId));
    if (!ev) { linhas.push({ ...it, corAtual: null, situacao: 'nao_encontrado' }); continue; }
    if (it.pendencia || !it.corEsperada) { linhas.push({ ...it, corAtual: ev.colorId, situacao: 'pendente' }); continue; }
    linhas.push({ ...it, corAtual: ev.colorId, situacao: ev.colorId === it.corEsperada ? 'correta' : 'corrigir' });
  }
  return linhas;
}

/**
 * Executa a correção: só os itens "corrigir", em lotes, com novas tentativas para falhas temporárias.
 * Cada alteração fica na auditoria (cor anterior e nova), permitindo reverter. Idempotente: relê a cor antes de alterar.
 */
export async function executarCorrecao(
  pool: pg.Pool, organizacaoId: string, usuarioId: string, linhas: LinhaRelatorio[], google: GoogleCores,
  opcoes: { lote: string; tamanhoLote?: number; pausaMs?: number } ,
): Promise<LinhaRelatorio[]> {
  const tamanho = opcoes.tamanhoLote ?? 20;
  const alvo = linhas.filter((l) => l.situacao === 'corrigir');
  for (let i = 0; i < alvo.length; i += tamanho) {
    for (const l of alvo.slice(i, i + tamanho)) {
      try {
        const atual = await comTentativas(() => google.obter(l.calendarId, l.eventoId));
        if (!atual) { l.situacao = 'nao_encontrado'; continue; }
        if (atual.colorId === l.corEsperada) { l.situacao = 'correta'; continue; }
        l.corAtual = atual.colorId;
        await comTentativas(() => google.alterar(l.calendarId, l.eventoId, l.corEsperada));
        l.resultado = 'corrigido';
      } catch (e) {
        l.resultado = 'falha';
        l.erro = e instanceof Error ? e.message : String(e);
      }
      await comOrganizacao(pool, organizacaoId, (c) => registrar(c, {
        organizacaoId, usuarioId, acao: 'cor_evento_agenda_corrigida', alvoTipo: 'agendamento_food_truck', alvoId: l.referencia,
        dados: { lote: opcoes.lote, eventoId: l.eventoId, calendarId: l.calendarId, origem: l.origem, anterior: l.corAtual, nova: l.corEsperada, resultado: l.resultado ?? 'ignorado', erro: l.erro ?? null },
      }));
    }
    if (opcoes.pausaMs && i + tamanho < alvo.length) await new Promise((r) => setTimeout(r, opcoes.pausaMs));
  }
  return linhas;
}

/**
 * Reverte um lote: volta a cor anterior registrada, somente se o evento ainda estiver com a cor aplicada pela correção
 * (não sobrescreve mudanças posteriores). Altera só o colorId.
 */
export async function reverterCorrecao(pool: pg.Pool, organizacaoId: string, usuarioId: string, lote: string, google: GoogleCores): Promise<{ revertidos: number; mantidos: number; falhas: number }> {
  const registros = await comOrganizacao(pool, organizacaoId, async (c) => (await c.query(
    `SELECT alvo_id, dados FROM auditoria.eventos
      WHERE organizacao_id = $1 AND acao = 'cor_evento_agenda_corrigida' AND dados->>'lote' = $2 AND dados->>'resultado' = 'corrigido'`,
    [organizacaoId, lote],
  )).rows as { alvo_id: string; dados: { eventoId: string; calendarId: string; anterior: string | null; nova: string } }[]);
  const total = { revertidos: 0, mantidos: 0, falhas: 0 };
  for (const r of registros) {
    try {
      const atual = await comTentativas(() => google.obter(r.dados.calendarId, r.dados.eventoId));
      if (!atual || atual.colorId !== r.dados.nova) { total.mantidos++; continue; }
      await comTentativas(() => google.alterar(r.dados.calendarId, r.dados.eventoId, r.dados.anterior));
      total.revertidos++;
      await comOrganizacao(pool, organizacaoId, (c) => registrar(c, {
        organizacaoId, usuarioId, acao: 'cor_evento_agenda_revertida', alvoTipo: 'agendamento_food_truck', alvoId: r.alvo_id,
        dados: { lote, eventoId: r.dados.eventoId, de: r.dados.nova, para: r.dados.anterior },
      }));
    } catch { total.falhas++; }
  }
  return total;
}

export function resumoRelatorio(linhas: LinhaRelatorio[]) {
  const n = (f: (l: LinhaRelatorio) => boolean) => linhas.filter(f).length;
  return {
    analisados: linhas.length,
    corretos: n((l) => l.situacao === 'correta'),
    aCorrigir: n((l) => l.situacao === 'corrigir' && !l.resultado),
    corrigidos: n((l) => l.resultado === 'corrigido'),
    falhas: n((l) => l.resultado === 'falha'),
    naoEncontrados: n((l) => l.situacao === 'nao_encontrado'),
    pendentes: n((l) => l.situacao === 'pendente'),
    foodTruck: n((l) => l.origem === 'food_truck'),
    restaurante: n((l) => l.origem === 'restaurante'),
    associacao: n((l) => l.origem === 'associacao'),
  };
}

export const nomeCor = (id: string | null) => (id ? `${PALETA_GOOGLE[id]?.nome ?? `cor ${id}`} (${id})` : 'cor da agenda');

/** Novas tentativas para limite de requisições (429) e falhas temporárias (5xx), com espera crescente. */
export async function comTentativas<T>(f: () => Promise<T>, tentativas = 4, esperaMs = 500): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      if (i >= tentativas - 1 || !(status === 429 || status >= 500)) throw e;
      await new Promise((r) => setTimeout(r, esperaMs * 2 ** i));
    }
  }
}
