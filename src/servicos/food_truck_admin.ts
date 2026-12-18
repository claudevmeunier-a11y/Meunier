import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import type { CategoriaFoodTruck } from './food_truck';

export type FichaAdmin = {
  usuarioId: string;
  nome: string;
  tipoComida: CategoriaFoodTruck;
  responsavelNome: string;
  whatsapp: string;
  placa: string;
  temDocumento: boolean;
};

export type VisitaAdmin = { id: string; data: string; nome: string; categoria: CategoriaFoodTruck; eventoId: string | null };

/** Food trucks cadastrados. Não traz CPF nem o documento (o documento tem rota própria). */
export async function listarFichasAdmin(pool: pg.Pool, ctx: Contexto): Promise<FichaAdmin[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT usuario_id, nome, tipo_comida, responsavel_nome, whatsapp, placa, (documento IS NOT NULL) AS tem_documento
         FROM servicos.fichas_food_truck ORDER BY nome`,
    );
    return r.rows.map((l) => ({
      usuarioId: l.usuario_id as string,
      nome: l.nome as string,
      tipoComida: l.tipo_comida as CategoriaFoodTruck,
      responsavelNome: l.responsavel_nome as string,
      whatsapp: l.whatsapp as string,
      placa: l.placa as string,
      temDocumento: Boolean(l.tem_documento),
    }));
  });
}

/** Visitas marcadas a partir de hoje, em ordem de data. */
export async function visitasMarcadasAdmin(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<VisitaAdmin[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, nome, categoria, evento_id
         FROM servicos.agendamentos_food_truck
        WHERE estado IN ('agendada','confirmada') AND data >= $1
        ORDER BY data, criado_em
        LIMIT 200`,
      [hoje],
    );
    return r.rows.map((l) => ({
      id: l.id as string,
      data: l.data as string,
      nome: l.nome as string,
      categoria: l.categoria as CategoriaFoodTruck,
      eventoId: (l.evento_id as string | null) ?? null,
    }));
  });
}

/** Visitas confirmadas que já aconteceram (últimos 14 dias): a administração marca falta se não compareceu. */
export async function visitasParaFaltaAdmin(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<VisitaAdmin[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, nome, categoria, evento_id
         FROM servicos.agendamentos_food_truck
        WHERE estado = 'confirmada' AND data <= $1::date AND data >= ($1::date - 14) AND presenca_registrada_em IS NULL
          AND data >= coalesce((SELECT confirmacao_desde FROM servicos.parametros_food_truck), '-infinity'::date)
        ORDER BY data, criado_em
        LIMIT 200`,
      [hoje],
    );
    return r.rows.map((l) => ({
      id: l.id as string,
      data: l.data as string,
      nome: l.nome as string,
      categoria: l.categoria as CategoriaFoodTruck,
      eventoId: (l.evento_id as string | null) ?? null,
    }));
  });
}
