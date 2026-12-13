import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroLimite, ErroValidacao } from '../nucleo/erros';

/** Limite por dia e por categoria: no máximo 4 Food Trucks por dia (2 salgados, 1 doce, 1 livre). */
export const LIMITE_DIARIO = { salgado: 2, doce: 1, livre: 1 } as const;
export type CategoriaFoodTruck = keyof typeof LIMITE_DIARIO;

/** Emoji do evento na agenda, por categoria. */
export const EMOJI_CATEGORIA: Record<CategoriaFoodTruck, string> = { salgado: '🥟', doce: '🍩', livre: '🛍️' };

const CATEGORIA_ROTULO: Record<CategoriaFoodTruck, string> = { salgado: 'salgado', doce: 'doce', livre: 'livre' };

const DATA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Marca a visita. A trava por organização e data impede duas marcações simultâneas
 * de estourarem o limite. Retorna o id do agendamento.
 */
export async function agendarFoodTruck(
  pool: pg.Pool,
  organizacaoId: string,
  p: {
    data: string;
    categoria: CategoriaFoodTruck;
    nome: string;
    agendadoPor: string;
    /** Cria o evento na agenda; se falhar, a marcação inteira é desfeita. */
    criarEvento?: (dados: { titulo: string; data: string; descricao: string }) => Promise<string>;
  },
): Promise<string> {
  if (!DATA_VALIDA.test(p.data)) throw new ErroValidacao('Data inválida');
  if (!(p.categoria in LIMITE_DIARIO)) throw new ErroValidacao('Categoria inválida');
  const nome = p.nome.trim();
  if (nome.length < 1 || nome.length > 200) throw new ErroValidacao('Informe o nome do Food Truck');

  return comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${p.data}`]);
    const ocupadas = (await c.query(
      "SELECT count(*)::int AS total FROM servicos.agendamentos_food_truck WHERE data = $1 AND categoria = $2 AND estado IN ('agendada','confirmada')",
      [p.data, p.categoria],
    )).rows[0].total as number;
    if (ocupadas >= LIMITE_DIARIO[p.categoria]) {
      throw new ErroLimite('Esta data já está completa para esta categoria. Escolha outra data.');
    }
    const eventoId = p.criarEvento
      ? await p.criarEvento({ titulo: `${EMOJI_CATEGORIA[p.categoria]} ${nome}`, data: p.data, descricao: `Food Truck · ${CATEGORIA_ROTULO[p.categoria]} · visita das 18h às 22h` })
      : null;
    const r = await c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [organizacaoId, p.data, p.categoria, nome, p.agendadoPor, eventoId],
    );
    return r.rows[0].id as string;
  });
}

/** Quantas vagas ainda existem em cada categoria no dia. */
export async function vagasDoDia(pool: pg.Pool, organizacaoId: string, data: string): Promise<Record<CategoriaFoodTruck, number>> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query("SELECT categoria, count(*)::int AS total FROM servicos.agendamentos_food_truck WHERE data = $1 AND estado IN ('agendada','confirmada') GROUP BY categoria", [data]),
  );
  const usadas: Record<string, number> = {};
  for (const linha of r.rows) usadas[linha.categoria] = linha.total;
  return {
    salgado: LIMITE_DIARIO.salgado - (usadas.salgado ?? 0),
    doce: LIMITE_DIARIO.doce - (usadas.doce ?? 0),
    livre: LIMITE_DIARIO.livre - (usadas.livre ?? 0),
  };
}
