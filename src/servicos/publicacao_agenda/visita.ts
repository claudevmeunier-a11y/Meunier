import type pg from 'pg';
import { comOrganizacao } from '../../nucleo/db';
import { AGENDA_ASSOCIACAO_ID, publicarEventoAgenda } from '../agenda_google';
import { dadosPublicacaoDaFicha, lerFicha, type FichaFoodTruck } from '../food_truck_ficha';
import { parametrosFoodTruck } from '../food_truck_parametros';
import { contextoFoodTruck } from './contexto';
import { lerCoresAgenda } from './cores';
import { publicacaoFoodTruck } from './food_truck';

/** Publica (ou atualiza, com eventoId) a visita na Agenda Oficial, com o horário e as cores vigentes. */
export async function publicarVisitaFoodTruck(
  pool: pg.Pool, organizacaoId: string, p: { ficha: FichaFoodTruck; data: string; usuarioId: string; eventoId?: string },
  publicar: typeof publicarEventoAgenda = publicarEventoAgenda,
): Promise<string> {
  const [cores, parametros] = await Promise.all([lerCoresAgenda(pool, organizacaoId), parametrosFoodTruck(pool, organizacaoId)]);
  const contexto = contextoFoodTruck(cores, parametros);
  // Horário do próprio fornecedor (ficha), quando informado; senão, a faixa da Parametrização.
  if (p.ficha.horario) contexto.horario = { ...p.ficha.horario };
  return publicar({
    calendarId: AGENDA_ASSOCIACAO_ID,
    publicacao: publicacaoFoodTruck(dadosPublicacaoDaFicha(p.ficha, p.data), contexto),
    eventoId: p.eventoId,
    marcador: { tipo: 'food_truck', referencia: `${p.usuarioId}:${p.data}` },
  });
}

/** Depois de mudar o horário: atualiza os eventos já publicados de hoje em diante. Falha em um não impede os demais. */
export async function republicarVisitasFuturas(
  pool: pg.Pool, organizacaoId: string, hoje: string, publicar: typeof publicarEventoAgenda = publicarEventoAgenda,
): Promise<{ atualizados: number; falhas: number }> {
  const visitas = (await comOrganizacao(pool, organizacaoId, (c) => c.query(
    `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, agendado_por, evento_id FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND data >= $2::date AND estado IN ('agendada','confirmada') AND evento_id IS NOT NULL ORDER BY data`,
    [organizacaoId, hoje],
  ))).rows as { id: string; data: string; agendado_por: string; evento_id: string }[];
  let atualizados = 0;
  let falhas = 0;
  for (const v of visitas) {
    try {
      const ficha = await lerFicha(pool, organizacaoId, v.agendado_por);
      if (!ficha) { falhas++; continue; }
      const eventoId = await publicarVisitaFoodTruck(pool, organizacaoId, { ficha, data: v.data, usuarioId: v.agendado_por, eventoId: v.evento_id }, publicar);
      if (eventoId !== v.evento_id) {
        await comOrganizacao(pool, organizacaoId, (c) => c.query('UPDATE servicos.agendamentos_food_truck SET evento_id = $3 WHERE organizacao_id = $1 AND id = $2', [organizacaoId, v.id, eventoId]));
      }
      atualizados++;
    } catch { falhas++; }
  }
  return { atualizados, falhas };
}
