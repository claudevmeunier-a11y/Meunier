import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { HORARIO_FOOD_TRUCK } from '../servicos/agenda_google';
import { CALENDARIOS, type Calendario } from '../servicos/eventos_associacao';

/** Compromissos de um dia, lidos da agenda única (eventos da associação e visitas de food truck). Sem duplicar o Google Agenda. */
export interface Compromisso {
  /** HH:MM; null quando o evento ocupa o dia inteiro. */
  horario: string | null;
  titulo: string;
  categoria: string;
}

export async function compromissosDoDia(pool: pg.Pool, ctx: Contexto, dia: string): Promise<Compromisso[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const eventos = await c.query(
      `SELECT titulo, agenda FROM servicos.eventos_associacao WHERE organizacao_id = $1 AND data = $2 ORDER BY titulo`,
      [ctx.organizacaoId, dia],
    );
    const visitas = await c.query(
      `SELECT nome FROM servicos.agendamentos_food_truck
        WHERE organizacao_id = $1 AND data = $2 AND estado IN ('agendada','confirmada') ORDER BY nome`,
      [ctx.organizacaoId, dia],
    );
    return [
      ...eventos.rows.map((l) => ({ horario: null, titulo: l.titulo as string, categoria: CALENDARIOS[l.agenda as Calendario] ?? 'Associação' })),
      ...visitas.rows.map((l) => ({ horario: HORARIO_FOOD_TRUCK.inicio, titulo: l.nome as string, categoria: 'Food Truck' })),
    ];
  });
}
