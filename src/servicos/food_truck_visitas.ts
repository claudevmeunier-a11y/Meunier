import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { CategoriaFoodTruck } from './food_truck';
import { JANELA_FALTAS_DIAS } from './food_truck_central';

/**
 * Situação de acompanhamento da visita, derivada dos estados existentes (nenhuma regra nova):
 * - agendada: marcada, ainda sem confirmação do fornecedor;
 * - confirmada: confirmada para uma data futura;
 * - aguardando: confirmada, data já chegou e dentro da janela em que a Administração trata faltas;
 * - realizada: presença registrada pela Administração, ou confirmada fora da janela / antes do início da confirmação, sem falta;
 * - falta: falta registrada;
 * - cancelada: cancelada pelo fornecedor ou pela Administração, ou vaga liberada.
 * Nenhuma visita vira falta automaticamente por ter passado do horário.
 */
export const SITUACOES_VISITA = ['agendada', 'confirmada', 'aguardando', 'realizada', 'falta', 'cancelada'] as const;
export type SituacaoVisita = (typeof SITUACOES_VISITA)[number];

const SITUACAO_SQL = `CASE
  WHEN a.estado = 'agendada' THEN 'agendada'
  WHEN a.estado = 'confirmada' AND a.data > $1::date THEN 'confirmada'
  WHEN a.estado = 'confirmada' AND a.presenca_registrada_em IS NULL AND a.data >= ($1::date - $2::int)
       AND a.data >= coalesce((SELECT p.confirmacao_desde FROM servicos.parametros_food_truck p), '-infinity'::date) THEN 'aguardando'
  WHEN a.estado = 'confirmada' THEN 'realizada'
  WHEN a.estado = 'falta' THEN 'falta'
  ELSE 'cancelada' END`;

export type FiltrosVisitas = {
  de?: string;
  ate?: string;
  busca?: string;
  categoria?: CategoriaFoodTruck;
  situacao?: SituacaoVisita;
  /** Estado original da reserva (não confundir com situação de comparecimento). */
  reserva?: 'agendada' | 'confirmada';
};

export type VisitaAcompanhamento = {
  id: string;
  data: string;
  nome: string;
  categoria: CategoriaFoodTruck;
  estado: string;
  situacao: SituacaoVisita;
  usuarioId: string;
  solicitadoEm: string;
  estadoEm: string | null;
};

export type ResultadoVisitas = { itens: VisitaAcompanhamento[]; contagem: Record<SituacaoVisita, number>; limitado: boolean };

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const LIMITE = 300;

/** Visitas com filtros (período, fornecedor, categoria, situação) e contagem por situação. Exige food_truck.gerenciar. */
export async function listarVisitasAdmin(pool: pg.Pool, ctx: Contexto, hoje: string, filtros: FiltrosVisitas = {}): Promise<ResultadoVisitas> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const args: unknown[] = [hoje, JANELA_FALTAS_DIAS];
    const cond: string[] = [];
    if (filtros.de && DATA.test(filtros.de)) { args.push(filtros.de); cond.push(`a.data >= $${args.length}::date`); }
    if (filtros.ate && DATA.test(filtros.ate)) { args.push(filtros.ate); cond.push(`a.data <= $${args.length}::date`); }
    const busca = filtros.busca?.trim().slice(0, 100);
    if (busca) { args.push(`%${busca.replace(/[\\%_]/g, (m) => `\\${m}`)}%`); cond.push(`a.nome ILIKE $${args.length}`); }
    if (filtros.categoria) { args.push(filtros.categoria); cond.push(`a.categoria = $${args.length}`); }
    if (filtros.reserva === 'agendada' || filtros.reserva === 'confirmada') { args.push(filtros.reserva); cond.push(`a.estado = $${args.length}`); }
    const onde = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
    // A contagem considera os demais filtros, mas não a situação, para orientar a escolha do grupo.
    const cont = await c.query(
      `SELECT ${SITUACAO_SQL} AS situacao, count(*)::int AS n FROM servicos.agendamentos_food_truck a ${onde} GROUP BY 1`,
      args,
    );
    const contagem = Object.fromEntries(SITUACOES_VISITA.map((s) => [s, 0])) as Record<SituacaoVisita, number>;
    for (const l of cont.rows) contagem[l.situacao as SituacaoVisita] = l.n as number;
    const argsLista = [...args];
    let ondeLista = onde;
    if (filtros.situacao && (SITUACOES_VISITA as readonly string[]).includes(filtros.situacao)) {
      argsLista.push(filtros.situacao);
      ondeLista = `${onde ? `${onde} AND` : 'WHERE'} ${SITUACAO_SQL} = $${argsLista.length}`;
    }
    const r = await c.query(
      `SELECT a.id, to_char(a.data, 'YYYY-MM-DD') AS data, a.nome, a.categoria, a.estado, a.agendado_por, a.criado_em, a.estado_em,
              ${SITUACAO_SQL} AS situacao
         FROM servicos.agendamentos_food_truck a ${ondeLista}
        ORDER BY a.data DESC, a.criado_em DESC
        LIMIT ${LIMITE + 1}`,
      argsLista,
    );
    const linhas = r.rows.slice(0, LIMITE);
    return {
      itens: linhas.map((l) => ({
        id: l.id as string,
        data: l.data as string,
        nome: l.nome as string,
        categoria: l.categoria as CategoriaFoodTruck,
        estado: l.estado as string,
        situacao: l.situacao as SituacaoVisita,
        usuarioId: l.agendado_por as string,
        solicitadoEm: (l.criado_em as Date).toISOString(),
        estadoEm: l.estado_em ? (l.estado_em as Date).toISOString() : null,
      })),
      contagem,
      limitado: r.rows.length > LIMITE,
    };
  });
}

/** Evolução mensal da própria conta, com a mesma situação de comparecimento usada pela Administração. */
export async function visitasMensaisFornecedor(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<{ ano: number; mes: number; total: number }[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.agendar');
    const r = await c.query(
      `SELECT extract(year from a.data)::int AS ano, extract(month from a.data)::int AS mes, count(*)::int AS total
         FROM servicos.agendamentos_food_truck a
        WHERE a.organizacao_id = $3 AND a.agendado_por = $4 AND a.data <= $1::date
          AND (${SITUACAO_SQL}) = 'realizada'
        GROUP BY 1, 2 ORDER BY 1, 2`,
      [hoje, JANELA_FALTAS_DIAS, ctx.organizacaoId, ctx.usuarioId],
    );
    return r.rows.map(({ ano, mes, total }) => ({ ano, mes, total }));
  });
}
