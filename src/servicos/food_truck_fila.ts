import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import type { CategoriaFoodTruck } from './food_truck';
import { registrarMovimento } from './food_truck_automacao';

export type MinhaInscricao = {
  id: string;
  data: string;
  categoria: CategoriaFoodTruck;
  protocolo: string;
  estado: string;
  /** Posição atual entre quem aguarda (1 = primeiro). Null se já não estiver aguardando. */
  posicao: number | null;
  /** Horário limite para confirmar a vaga reservada (HH:MM, Brasília). */
  prazo: string | null;
};

/** Posições são calculadas por data e categoria, na ordem de ingresso (criado_em, depois id). */
const SQL_POSICAO = `
  SELECT f.id, to_char(f.data, 'YYYY-MM-DD') AS data, f.categoria, f.protocolo, f.estado,
         to_char(f.prazo_em AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI') AS prazo,
         CASE WHEN f.estado = 'aguardando' THEN
           (SELECT count(*)::int FROM servicos.fila_espera_food_truck g
             WHERE g.organizacao_id = f.organizacao_id AND g.data = f.data AND g.categoria = f.categoria
               AND g.estado = 'aguardando' AND (g.criado_em, g.id) <= (f.criado_em, f.id))
         END AS posicao
    FROM servicos.fila_espera_food_truck f`;

/** Inscrições ativas (aguardando ou convocada) da pessoa, a partir de hoje. */
export async function minhasInscricoesFila(pool: pg.Pool, organizacaoId: string, usuarioId: string, hoje: string): Promise<MinhaInscricao[]> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT * FROM (${SQL_POSICAO}) x
        WHERE x.id IN (SELECT id FROM servicos.fila_espera_food_truck
                        WHERE organizacao_id = $1 AND usuario_id = $2 AND estado IN ('aguardando','convocada'))
          AND x.data >= $3
        ORDER BY x.data, x.categoria`,
      [organizacaoId, usuarioId, hoje],
    );
    return r.rows.map((row) => ({
      id: row.id, data: row.data, categoria: row.categoria, protocolo: row.protocolo ?? '', estado: row.estado, posicao: row.posicao, prazo: row.prazo,
    }));
  });
}

/** Quantas pessoas aguardam uma data e categoria, e a inscrição da própria pessoa, se houver. */
export async function situacaoFila(
  pool: pg.Pool,
  organizacaoId: string,
  usuarioId: string,
  data: string,
  categoria: CategoriaFoodTruck,
): Promise<{ aguardando: number; minha: MinhaInscricao | null }> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const total = (await c.query(
      `SELECT count(*)::int AS total FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND data = $2 AND categoria = $3 AND estado = 'aguardando'`,
      [organizacaoId, data, categoria],
    )).rows[0].total as number;
    const minhaLinha = (await c.query(
      `SELECT * FROM (${SQL_POSICAO}) x
        WHERE x.id IN (SELECT id FROM servicos.fila_espera_food_truck
                        WHERE organizacao_id = $1 AND usuario_id = $2 AND data = $3 AND categoria = $4
                          AND estado IN ('aguardando','convocada'))`,
      [organizacaoId, usuarioId, data, categoria],
    )).rows[0];
    const minha = minhaLinha
      ? { id: minhaLinha.id, data: minhaLinha.data, categoria: minhaLinha.categoria, protocolo: minhaLinha.protocolo ?? '', estado: minhaLinha.estado, posicao: minhaLinha.posicao, prazo: minhaLinha.prazo }
      : null;
    return { aguardando: total, minha };
  });
}

/** A pessoa sai da fila. Só vale para inscrições aguardando, da própria pessoa. */
export async function desistirDaFila(pool: pg.Pool, organizacaoId: string, filaId: string, usuarioId: string): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'desistiu'
        WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND estado = 'aguardando'
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, filaId, usuarioId],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Não foi possível sair da fila. Ela pode já ter sido atualizada.');
    const l = r.rows[0];
    await registrarMovimento(c, organizacaoId, { filaId, data: l.data, categoria: l.categoria, tipo: 'desistiu', usuarioId });
  });
}
