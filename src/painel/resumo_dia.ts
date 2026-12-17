import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';

/** Contagens reais do painel fora da fila de solicitações. null = a conta não tem permissão para ver. */
export interface ResumoDia {
  reservasPendentes: number | null;
  ocorrenciasAbertas: number | null;
  reservasHoje: number | null;
  visitasFoodTruckHoje: number | null;
}

/** Só consulta o que a conta pode ver; a permissão é conferida aqui, no servidor. */
export async function resumoDoDia(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<ResumoDia> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    const contar = async (sql: string, params: unknown[]) => Number((await c.query(sql, params)).rows[0].n);
    const org = ctx.organizacaoId;
    const reservas = p.has('reservas.gerenciar');
    return {
      reservasPendentes: reservas
        ? await contar(`SELECT count(*) AS n FROM reservas.reservas WHERE organizacao_id = $1 AND estado = 'pendente' AND data >= $2::date`, [org, hoje]) : null,
      reservasHoje: reservas
        ? await contar(`SELECT count(*) AS n FROM reservas.reservas WHERE organizacao_id = $1 AND estado = 'aprovada' AND data = $2::date`, [org, hoje]) : null,
      ocorrenciasAbertas: p.has('ocorrencias.administrar')
        ? await contar(`SELECT count(*) AS n FROM servicos.ocorrencias WHERE organizacao_id = $1 AND estado <> 'respondido'`, [org]) : null,
      visitasFoodTruckHoje: p.has('food_truck.gerenciar')
        ? await contar(`SELECT count(*) AS n FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND data = $2::date AND estado IN ('agendada','confirmada')`, [org, hoje]) : null,
    };
  });
}

/** Saudação conforme a hora de São Paulo. */
export function saudacao(agora: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(agora));
  return h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde';
}
