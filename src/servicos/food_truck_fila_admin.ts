import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { lerConfigFila, type ConfigFila } from './food_truck_automacao';
import type { CategoriaFoodTruck } from './food_truck';

export type ResumoFila = {
  data: string;
  categoria: CategoriaFoodTruck;
  aguardando: number;
  convocadas: number;
  aceitas: number;
  recusadas: number;
  expiradas: number;
  desistencias: number;
  encerradas: number;
};

export type InscricaoAtiva = {
  id: string; protocolo: string; data: string; categoria: CategoriaFoodTruck; estado: string; posicao: number | null; prazo: string | null;
  /** Nome fantasia do Food Truck (dado comercial, não pessoal). */
  nome: string; ingresso: string; convocacoes: number;
};
export type MovimentoFila = { criadoEm: string; data: string; categoria: CategoriaFoodTruck; tipo: string; detalhe: string | null; protocolo: string | null };

/** Painel administrativo: configuração, filas por data e categoria, inscrições ativas e histórico. Sem dados pessoais (só o nome fantasia). */
export async function painelFilaAdmin(pool: pg.Pool, ctx: Contexto, hoje: string, mes?: string) {
  const inicioMes = mes && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(mes) ? `${mes}-01` : null;
  const inicio = inicioMes ?? hoje;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const config: ConfigFila = await lerConfigFila(c, ctx.organizacaoId);
    const resumos = (await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, categoria,
              count(*) FILTER (WHERE estado = 'aguardando')::int AS aguardando,
              count(*) FILTER (WHERE estado = 'convocada')::int AS convocadas,
              count(*) FILTER (WHERE estado = 'aceita')::int AS aceitas,
              count(*) FILTER (WHERE estado = 'recusada')::int AS recusadas,
              count(*) FILTER (WHERE estado = 'expirada')::int AS expiradas,
              count(*) FILTER (WHERE estado = 'desistiu')::int AS desistencias,
              count(*) FILTER (WHERE estado IN ('encerrada','cancelada_admin'))::int AS encerradas
         FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND data >= $2::date AND ($3::date IS NULL OR data < ($3::date + interval '1 month'))
        GROUP BY data, categoria ORDER BY data, categoria`,
      [ctx.organizacaoId, inicio, inicioMes],
    )).rows as ResumoFila[];
    const ativas = (await c.query(
      `SELECT q.id, q.protocolo, to_char(q.data, 'YYYY-MM-DD') AS data, q.categoria, q.estado,
              to_char(q.prazo_em AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI') AS prazo,
              to_char(q.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS ingresso,
              coalesce(f.nome, 'Food Truck') AS nome,
              (SELECT count(*)::int FROM servicos.movimentos_fila_food_truck m
                WHERE m.organizacao_id = q.organizacao_id AND m.fila_id = q.id AND m.tipo = 'convocada') AS convocacoes
         FROM servicos.fila_espera_food_truck q
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = q.organizacao_id AND f.usuario_id = q.usuario_id
        WHERE q.organizacao_id = $1 AND q.data >= $2::date AND ($3::date IS NULL OR q.data < ($3::date + interval '1 month')) AND q.estado IN ('aguardando','convocada')
        ORDER BY q.data, q.categoria, q.criado_em, q.id`,
      [ctx.organizacaoId, inicio, inicioMes],
    )).rows as { id: string; protocolo: string | null; data: string; categoria: CategoriaFoodTruck; estado: string; prazo: string | null; ingresso: string; nome: string; convocacoes: number }[];
    // Posição por data e categoria, na ordem de ingresso (só quem aguarda tem posição).
    const contagem: Record<string, number> = {};
    const inscricoes: InscricaoAtiva[] = ativas.map((a) => {
      const chave = `${a.data}|${a.categoria}`;
      let posicao: number | null = null;
      if (a.estado === 'aguardando') {
        contagem[chave] = (contagem[chave] ?? 0) + 1;
        posicao = contagem[chave];
      }
      return { id: a.id, protocolo: a.protocolo ?? '', data: a.data, categoria: a.categoria, estado: a.estado, posicao, prazo: a.prazo, nome: a.nome, ingresso: a.ingresso, convocacoes: a.convocacoes };
    });
    const historico = (await c.query(
      `SELECT to_char(m.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') AS criado_em,
              to_char(m.data, 'YYYY-MM-DD') AS data, m.categoria, m.tipo, m.detalhe, f.protocolo
         FROM servicos.movimentos_fila_food_truck m
         LEFT JOIN servicos.fila_espera_food_truck f ON f.organizacao_id = m.organizacao_id AND f.id = m.fila_id
        WHERE m.organizacao_id = $1
          AND ($2::date IS NULL OR (m.data >= $2::date AND m.data < ($2::date + interval '1 month')))
        ORDER BY m.criado_em DESC LIMIT 100`,
      [ctx.organizacaoId, inicioMes],
    )).rows.map((h) => ({ criadoEm: h.criado_em as string, data: h.data as string, categoria: h.categoria as CategoriaFoodTruck, tipo: h.tipo as string, detalhe: (h.detalhe as string | null) ?? null, protocolo: (h.protocolo as string | null) ?? null })) as MovimentoFila[];
    return { config, resumos, inscricoes, historico };
  });
}

/** Salva a parametrização da fila. Valores são validados no servidor e registrados na trilha. */
export async function salvarConfigFilaAdmin(pool: pg.Pool, ctx: Contexto, cfg: ConfigFila): Promise<void> {
  if (cfg.maxPorFila !== null && (!Number.isInteger(cfg.maxPorFila) || cfg.maxPorFila < 1 || cfg.maxPorFila > 500)) throw new ErroValidacao('Máximo por fila: de 1 a 500, ou vazio para sem limite.');
  if (!Number.isInteger(cfg.prazoMinutos) || cfg.prazoMinutos < 15 || cfg.prazoMinutos > 1440) throw new ErroValidacao('Prazo para confirmar: de 15 a 1440 minutos.');
  if (!Number.isInteger(cfg.antecedenciaHoras) || cfg.antecedenciaHoras < 0 || cfg.antecedenciaHoras > 720) throw new ErroValidacao('Antecedência limite: de 0 a 720 horas.');
  if (cfg.horarioLimite !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(cfg.horarioLimite)) throw new ErroValidacao('Horário limite inválido.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    await c.query(
      `INSERT INTO servicos.configuracao_fila_food_truck
         (organizacao_id, ativa, max_por_fila, prazo_minutos, antecedencia_horas, horario_limite, canal_email, atualizado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (organizacao_id) DO UPDATE SET
         ativa = EXCLUDED.ativa, max_por_fila = EXCLUDED.max_por_fila, prazo_minutos = EXCLUDED.prazo_minutos,
         antecedencia_horas = EXCLUDED.antecedencia_horas, horario_limite = EXCLUDED.horario_limite,
         canal_email = EXCLUDED.canal_email, atualizado_em = now(), atualizado_por = EXCLUDED.atualizado_por`,
      [ctx.organizacaoId, cfg.ativa, cfg.maxPorFila, cfg.prazoMinutos, cfg.antecedenciaHoras, cfg.horarioLimite, cfg.canalEmail, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'fila_food_truck_configurada', alvoTipo: 'fila_food_truck', dados: { ...cfg } });
  });
}
