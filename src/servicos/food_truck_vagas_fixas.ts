import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import type { CategoriaFoodTruck } from './food_truck';

/**
 * Vaga fixa semanal: o mesmo food truck, no mesmo dia da semana, com horário próprio opcional.
 * A rotina diária cria as visitas das próximas semanas (já confirmadas). Visita cancelada não é recriada.
 */
export type VagaFixa = {
  id: string; usuarioId: string; nome: string; diaSemana: number; categoria: CategoriaFoodTruck;
  horaInicio: string | null; horaFim: string | null; eventoRecorrenteId: string | null;
};

export const DIAS_SEMANA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const SEMANAS_A_FRENTE = 8;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function listarVagasFixas(pool: pg.Pool, ctx: Contexto): Promise<VagaFixa[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT v.id, v.usuario_id, coalesce(f.nome, '—') AS nome, v.dia_semana, v.categoria,
              to_char(v.hora_inicio, 'HH24:MI') AS hi, to_char(v.hora_fim, 'HH24:MI') AS hf, v.evento_recorrente_id
         FROM servicos.vagas_fixas_food_truck v
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = v.organizacao_id AND f.usuario_id = v.usuario_id
        WHERE v.ativo ORDER BY v.dia_semana, nome`,
    );
    return r.rows.map((l) => ({
      id: l.id, usuarioId: l.usuario_id, nome: l.nome, diaSemana: Number(l.dia_semana), categoria: l.categoria,
      horaInicio: l.hi ?? null, horaFim: l.hf ?? null, eventoRecorrenteId: l.evento_recorrente_id ?? null,
    }));
  });
}

export type DadosVagaFixa = {
  usuarioId: string; diaSemana: number; categoria: CategoriaFoodTruck;
  horaInicio?: string | null; horaFim?: string | null;
};

export function validarVagaFixa(d: DadosVagaFixa): { hi: string | null; hf: string | null } {
  if (!Number.isInteger(d.diaSemana) || d.diaSemana < 1 || d.diaSemana > 7) throw new ErroValidacao('Escolha o dia da semana');
  if (!['salgado', 'doce', 'livre'].includes(d.categoria)) throw new ErroValidacao('Escolha a vaga (salgado, doce ou livre)');
  const hi = d.horaInicio?.trim() || null;
  const hf = d.horaFim?.trim() || null;
  if ((hi === null) !== (hf === null)) throw new ErroValidacao('Informe o início e o fim do horário, ou deixe os dois em branco');
  if (hi && hf) {
    if (!HORA.test(hi) || !HORA.test(hf)) throw new ErroValidacao('Horário inválido (use HH:MM)');
    if (hf <= hi) throw new ErroValidacao('O fim do horário deve ser depois do início');
  }
  return { hi, hf };
}

export async function criarVagaFixa(pool: pg.Pool, ctx: Contexto, d: DadosVagaFixa, hoje: string): Promise<string> {
  const { hi, hf } = validarVagaFixa(d);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const ficha = await c.query('SELECT nome FROM servicos.fichas_food_truck WHERE usuario_id = $1', [d.usuarioId]);
    if (!ficha.rowCount) throw new ErroValidacao('Food truck não encontrado');
    const existe = await c.query(
      'SELECT 1 FROM servicos.vagas_fixas_food_truck WHERE usuario_id = $1 AND dia_semana = $2 AND ativo', [d.usuarioId, d.diaSemana]);
    if (existe.rowCount) throw new ErroValidacao('Este food truck já tem vaga fixa nesse dia');
    const r = await c.query(
      `INSERT INTO servicos.vagas_fixas_food_truck (organizacao_id, usuario_id, dia_semana, categoria, hora_inicio, hora_fim)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [ctx.organizacaoId, d.usuarioId, d.diaSemana, d.categoria, hi, hf],
    );
    const id = r.rows[0].id as string;
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_vaga_fixa_criada', alvoTipo: 'vaga_fixa', alvoId: id,
      dados: { fornecedor: d.usuarioId, diaSemana: d.diaSemana, categoria: d.categoria, horaInicio: hi, horaFim: hf },
    });
    await gerarVisitasFixas(c, ctx.organizacaoId, hoje);
    return id;
  });
}

/** Encerra a vaga fixa. As visitas já criadas continuam; novas deixam de ser geradas. */
export async function encerrarVagaFixa(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query('UPDATE servicos.vagas_fixas_food_truck SET ativo = false WHERE id = $1 AND ativo RETURNING usuario_id, dia_semana', [id]);
    if (!r.rowCount) throw new ErroValidacao('Vaga fixa não encontrada');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_vaga_fixa_encerrada', alvoTipo: 'vaga_fixa', alvoId: id,
      dados: { fornecedor: r.rows[0].usuario_id, diaSemana: r.rows[0].dia_semana },
    });
  });
}

/**
 * Cria as visitas das vagas fixas de hoje até SEMANAS_A_FRENTE semanas. Idempotente: não cria se o food truck
 * já tem qualquer visita nessa data (inclusive cancelada, para respeitar o cancelamento).
 * Com evento recorrente do Google, liga cada visita à ocorrência do dia (id_AAAAMMDD), sem publicar outro evento.
 */
export async function gerarVisitasFixas(c: pg.PoolClient, organizacaoId: string, hoje: string): Promise<number> {
  const r = await c.query(
    `INSERT INTO servicos.agendamentos_food_truck
       (organizacao_id, data, categoria, nome, agendado_por, evento_id, estado, estado_em, lembrete_enviado_em, hora_inicio, hora_fim, vaga_fixa_id)
     SELECT v.organizacao_id, d::date, v.categoria, f.nome, v.usuario_id,
            CASE WHEN v.evento_recorrente_id IS NULL THEN NULL ELSE v.evento_recorrente_id || '_' || to_char(d, 'YYYYMMDD') END,
            'confirmada', now(), now(), v.hora_inicio, v.hora_fim, v.id
       FROM servicos.vagas_fixas_food_truck v
       JOIN servicos.fichas_food_truck f ON f.organizacao_id = v.organizacao_id AND f.usuario_id = v.usuario_id
       CROSS JOIN generate_series($2::date, $2::date + ($3::int * 7), interval '1 day') AS d
      WHERE v.organizacao_id = $1 AND v.ativo AND extract(isodow FROM d) = v.dia_semana
        AND NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a
                         WHERE a.organizacao_id = v.organizacao_id AND a.agendado_por = v.usuario_id AND a.data = d::date)`,
    [organizacaoId, hoje, SEMANAS_A_FRENTE],
  );
  return r.rowCount ?? 0;
}
