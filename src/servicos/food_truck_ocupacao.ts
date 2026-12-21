import type pg from 'pg';
import type { CategoriaFoodTruck } from './food_truck';
import { fornecedorEspecialSQL } from './food_truck_especiais';

/**
 * Fonte única para ocupação: reservas confirmadas/agendadas no portal,
 * eventos do Google arquivados ainda não representados por uma reserva,
 * e convocações vigentes da fila.
 *
 * O arquivo Google NÃO vira confirmação de presença nem gera multas.
 * Um evento que já possui qualquer registro de reserva (inclusive cancelado)
 * nunca é contado novamente pelo arquivo. Para um fornecedor identificado,
 * uma reserva ativa no mesmo dia também evita contagem duplicada quando
 * os IDs do Google diferem. Ocorrências duplicadas do mesmo fornecedor/dia
 * no arquivo são contadas uma vez.
 */
const SQL_OCUPACAO = `
WITH reservas AS (
  SELECT a.data, a.categoria, a.agendado_por AS fornecedor_id, a.evento_id
  FROM servicos.agendamentos_food_truck a
  WHERE a.organizacao_id = $1 AND a.data BETWEEN $2::date AND $3::date
    AND a.estado IN ('agendada', 'confirmada')
    AND NOT ${fornecedorEspecialSQL('a.organizacao_id', 'a.agendado_por', 'a.nome')}
), google_pendentes AS (
  SELECT g.data, g.categoria, g.fornecedor_id, g.evento_id,
         row_number() OVER (
           PARTITION BY g.data, coalesce(g.fornecedor_id::text, g.evento_id)
           ORDER BY g.evento_id
         ) AS posicao
  FROM servicos.agenda_google_arquivo g
  WHERE g.organizacao_id = $1
    AND g.data BETWEEN $2::date AND $3::date
    AND g.agenda = 'food_truck' AND g.ativo
    AND g.categoria IN ('salgado', 'doce', 'livre')
    AND NOT ${fornecedorEspecialSQL('g.organizacao_id', 'g.fornecedor_id', 'g.titulo')}
    AND g.evento_id IS DISTINCT FROM $4::text
    AND NOT EXISTS (
      SELECT 1 FROM servicos.agendamentos_food_truck a
      WHERE a.organizacao_id = g.organizacao_id AND a.evento_id = g.evento_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM reservas a
      WHERE g.fornecedor_id IS NOT NULL
        AND a.fornecedor_id = g.fornecedor_id AND a.data = g.data
    )
), vagas_ocupadas AS (
  SELECT data, categoria FROM reservas
  UNION ALL
  SELECT data, categoria FROM google_pendentes WHERE posicao = 1
  UNION ALL
  SELECT f.data, f.categoria
    FROM servicos.fila_espera_food_truck f
   WHERE f.organizacao_id = $1
     AND f.data BETWEEN $2::date AND $3::date
     AND f.estado = 'convocada' AND f.prazo_em > coalesce($6::timestamptz, now())
     AND f.id IS DISTINCT FROM $5::uuid
     AND NOT ${fornecedorEspecialSQL('f.organizacao_id', 'f.usuario_id')}
)
SELECT to_char(data, 'YYYY-MM-DD') AS data, categoria, count(*)::int AS total
FROM vagas_ocupadas GROUP BY data, categoria
`;

export type OcupacaoDia = Record<CategoriaFoodTruck, number>;

export async function ocupacaoFoodTruck(
  c: pg.PoolClient, organizacaoId: string, inicio: string, fim: string, ignorarEventoId: string | null = null, ignorarFilaId: string | null = null, agora?: Date,
): Promise<Record<string, OcupacaoDia>> {
  const r = await c.query(SQL_OCUPACAO, [organizacaoId, inicio, fim, ignorarEventoId, ignorarFilaId, agora ?? null]);
  const resultado: Record<string, OcupacaoDia> = {};
  for (const linha of r.rows) {
    const data = linha.data as string;
    resultado[data] ??= { salgado: 0, doce: 0, livre: 0 };
    resultado[data][linha.categoria as CategoriaFoodTruck] += Number(linha.total);
  }
  return resultado;
}

/** Reservas legadas são honradas, mas não se admite nova reserva enquanto qualquer limite estiver excedido. */
export function vagasRestantes(
  capacidade: OcupacaoDia, ocupadas: OcupacaoDia | undefined,
): OcupacaoDia {
  const atual = ocupadas ?? { salgado: 0, doce: 0, livre: 0 };
  if (atual.salgado > capacidade.salgado || atual.doce > capacidade.doce || atual.livre > capacidade.livre) {
    return { salgado: 0, doce: 0, livre: 0 };
  }
  return {
    salgado: Math.max(0, capacidade.salgado - (ocupadas?.salgado ?? 0)),
    doce: Math.max(0, capacidade.doce - (ocupadas?.doce ?? 0)),
    livre: Math.max(0, capacidade.livre - (ocupadas?.livre ?? 0)),
  };
}
