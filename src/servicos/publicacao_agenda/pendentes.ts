import type pg from 'pg';
import { comOrganizacao } from '../../nucleo/db';
import { AGENDA_ASSOCIACAO_ID, buscarEventoPorMarcador, excluirEventoAgenda } from '../agenda_google';
import { lerFicha } from '../food_truck_ficha';
import { publicarVisitaFoodTruck } from './visita';

type Dependencias = {
  buscar?: typeof buscarEventoPorMarcador;
  publicar?: typeof publicarVisitaFoodTruck;
  excluir?: (eventoId: string) => Promise<void>;
};

/**
 * Publica no Google as visitas que foram reservadas enquanto a agenda estava fora.
 * Antes de criar, procura o evento pelo marcador: o Google pode tê-lo criado sem que a resposta
 * tenha chegado. Vagas fixas ficam de fora, porque usam o evento recorrente.
 */
export async function publicarVisitasPendentes(
  pool: pg.Pool, organizacaoId: string, hoje: string, deps: Dependencias = {},
): Promise<{ publicados: number; falhas: number }> {
  const buscar = deps.buscar ?? buscarEventoPorMarcador;
  const publicar = deps.publicar ?? publicarVisitaFoodTruck;
  const excluir = deps.excluir ?? ((eventoId: string) => excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId }));
  const visitas = (await comOrganizacao(pool, organizacaoId, (c) => c.query(
    `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, agendado_por FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND data >= $2::date AND estado IN ('agendada','confirmada')
        AND evento_id IS NULL AND vaga_fixa_id IS NULL AND agendado_por IS NOT NULL
      ORDER BY data LIMIT 20`,
    [organizacaoId, hoje],
  ))).rows as { id: string; data: string; agendado_por: string }[];
  let publicados = 0;
  let falhas = 0;
  for (const v of visitas) {
    try {
      const ficha = await lerFicha(pool, organizacaoId, v.agendado_por);
      if (!ficha) { falhas++; continue; }
      const existente = await buscar({ calendarId: AGENDA_ASSOCIACAO_ID, tipo: 'food_truck', referencia: `${v.agendado_por}:${v.data}` });
      const eventoId = await publicar(pool, organizacaoId, { ficha, data: v.data, usuarioId: v.agendado_por, eventoId: existente ?? undefined });
      const r = await comOrganizacao(pool, organizacaoId, (c) => c.query(
        `UPDATE servicos.agendamentos_food_truck SET evento_id = $3
          WHERE organizacao_id = $1 AND id = $2 AND evento_id IS NULL AND estado IN ('agendada','confirmada')`,
        [organizacaoId, v.id, eventoId],
      ));
      // Cancelada enquanto publicava: o evento não pode ficar na agenda.
      if (!r.rowCount) { await excluir(eventoId); continue; }
      publicados++;
    } catch { falhas++; }
  }
  return { publicados, falhas };
}
