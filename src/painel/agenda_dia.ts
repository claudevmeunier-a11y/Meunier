import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { lerParametros } from '../servicos/food_truck_parametros';
import { CALENDARIOS, type Calendario } from '../servicos/eventos_associacao';

/** Compromissos de um dia, lidos da agenda única (eventos da associação e visitas de food truck). Sem duplicar o Google Agenda. */
export interface Compromisso {
  /** HH:MM; null quando o evento ocupa o dia inteiro. */
  horario: string | null;
  titulo: string;
  categoria: string;
  local: string | null;
}

export async function compromissosDoDia(pool: pg.Pool, ctx: Contexto, dia: string): Promise<Compromisso[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const eventos = await c.query(
      `SELECT titulo, agenda, to_char(hora_inicio, 'HH24:MI') AS hora, local FROM servicos.eventos_associacao
        WHERE organizacao_id = $1 AND data = $2 AND cancelado_em IS NULL ORDER BY hora_inicio NULLS FIRST, titulo`,
      [ctx.organizacaoId, dia],
    );
    const visitas = await c.query(
      `SELECT nome FROM servicos.agendamentos_food_truck
        WHERE organizacao_id = $1 AND data = $2 AND estado IN ('agendada','confirmada') ORDER BY nome`,
      [ctx.organizacaoId, dia],
    );
    const par = await lerParametros(c, ctx.organizacaoId);
    return [
      ...eventos.rows.map((l) => ({ horario: (l.hora as string | null) ?? null, titulo: l.titulo as string, categoria: CALENDARIOS[l.agenda as Calendario] ?? 'Associação', local: (l.local as string | null) ?? null })),
      ...visitas.rows.map((l) => ({ horario: `${par.horaInicio}:00`, titulo: l.nome as string, categoria: 'Food Truck', local: null })),
    ].sort((a, b) => (a.horario ?? '').localeCompare(b.horario ?? ''));
  });
}
