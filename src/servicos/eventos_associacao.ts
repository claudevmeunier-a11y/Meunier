import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';

export const TIPOS_EVENTO = {
  festa_natal: 'Festa de Natal',
  papai_noel: 'Chegada do Papai Noel',
  dia_criancas: 'Festa do Dia das Crianças',
  halloween: 'Halloween',
  festa_junina: 'Festa junina',
  reveillon: 'Réveillon',
  aniversario_associacao: 'Aniversário da associação',
  outro: 'Outro evento',
} as const;
export type TipoEvento = keyof typeof TIPOS_EVENTO;

export const CALENDARIOS = { associacao: 'Associação', restaurante: 'Restaurante', food_truck: 'Food Truck' } as const;
export type Calendario = keyof typeof CALENDARIOS;

export type EventoAssociacao = { id: string; titulo: string; tipo: TipoEvento; data: string; descricao: string | null; agenda: Calendario };

/** Visita do food truck na agenda (sem dados pessoais de quem marcou). */
export type VisitaAgenda = { data: string; nome: string; categoria: string; estado: 'agendada' | 'confirmada' | 'falta' | 'cancelada' };

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export async function cadastrarEvento(
  pool: pg.Pool, ctx: Contexto, d: { titulo: string; tipo: string; data: string; descricao?: string; agenda?: string },
): Promise<string> {
  const titulo = d.titulo.trim();
  if (!titulo || titulo.length > 200) throw new ErroValidacao('Informe o nome do evento (até 200 caracteres).');
  if (!(d.tipo in TIPOS_EVENTO)) throw new ErroValidacao('Escolha o tipo do evento.');
  if (!DATA.test(d.data)) throw new ErroValidacao('Informe a data do evento.');

  const descricao = d.descricao?.trim() || null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.criar');
    // Só o Gestor do sistema escolhe o calendário. Administração grava como Associação; Restaurante, como Restaurante.
    const permissoes = await permissoesEfetivas(c, ctx);
    let agenda: Calendario;
    if (permissoes.has('agenda.escolher')) {
      agenda = (d.agenda ?? 'associacao') as Calendario;
      if (!(agenda in CALENDARIOS)) throw new ErroValidacao('Escolha a agenda do evento.');
    } else {
      agenda = permissoes.has('cadastro.gerenciar') ? 'associacao' : 'restaurante';
    }
    const r = await c.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, descricao, criado_por, agenda)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [ctx.organizacaoId, titulo, d.tipo, d.data, descricao, ctx.usuarioId, agenda],
    );
    const id = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_associacao_criado', alvoTipo: 'evento', alvoId: id, dados: { tipo: d.tipo, data: d.data } });
    return id;
  });
}

export async function listarEventos(pool: pg.Pool, ctx: Contexto, ano: number): Promise<EventoAssociacao[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const r = await c.query(
      `SELECT id, titulo, tipo, to_char(data, 'YYYY-MM-DD') AS data, descricao, agenda
         FROM servicos.eventos_associacao
        WHERE data BETWEEN $1 AND $2 AND cancelado_em IS NULL
        ORDER BY data, titulo`,
      [`${ano}-01-01`, `${ano}-12-31`],
    );
    return r.rows.map((l) => ({ id: l.id as string, titulo: l.titulo as string, tipo: l.tipo as TipoEvento, data: l.data as string, descricao: (l.descricao as string | null) ?? null, agenda: l.agenda as Calendario }));
  });
}

/** Quantos eventos de cada tipo aconteceram (ou estão marcados) no ano. */
export async function resumoEventosPorTipo(pool: pg.Pool, ctx: Contexto, ano: number): Promise<Record<TipoEvento, number>> {
  const eventos = await listarEventos(pool, ctx, ano);
  const resumo = Object.fromEntries(Object.keys(TIPOS_EVENTO).map((k) => [k, 0])) as Record<TipoEvento, number>;
  for (const e of eventos) resumo[e.tipo] += 1;
  return resumo;
}

/** Visitas do Food Truck no ano (agendadas ou confirmadas, e faltas já registradas). */
export async function visitasDoAno(pool: pg.Pool, ctx: Contexto, ano: number): Promise<VisitaAgenda[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const r = await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, nome, categoria, estado
         FROM servicos.agendamentos_food_truck
        WHERE estado IN ('agendada','confirmada','falta','cancelada') AND data BETWEEN $1 AND $2
        ORDER BY data, nome`,
      [`${ano}-01-01`, `${ano}-12-31`],
    );
    return r.rows.map((l) => ({ data: l.data as string, nome: l.nome as string, categoria: l.categoria as string, estado: l.estado as VisitaAgenda['estado'] }));
  });
}
