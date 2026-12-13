import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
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

export type EventoAssociacao = { id: string; titulo: string; tipo: TipoEvento; data: string; descricao: string | null };

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export async function cadastrarEvento(
  pool: pg.Pool, ctx: Contexto, d: { titulo: string; tipo: string; data: string; descricao?: string },
): Promise<string> {
  const titulo = d.titulo.trim();
  if (!titulo || titulo.length > 200) throw new ErroValidacao('Informe o nome do evento (até 200 caracteres).');
  if (!(d.tipo in TIPOS_EVENTO)) throw new ErroValidacao('Escolha o tipo do evento.');
  if (!DATA.test(d.data)) throw new ErroValidacao('Informe a data do evento.');
  const descricao = d.descricao?.trim() || null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.criar');
    const r = await c.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, descricao, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [ctx.organizacaoId, titulo, d.tipo, d.data, descricao, ctx.usuarioId],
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
      `SELECT id, titulo, tipo, to_char(data, 'YYYY-MM-DD') AS data, descricao
         FROM servicos.eventos_associacao
        WHERE data BETWEEN $1 AND $2
        ORDER BY data, titulo`,
      [`${ano}-01-01`, `${ano}-12-31`],
    );
    return r.rows.map((l) => ({ id: l.id as string, titulo: l.titulo as string, tipo: l.tipo as TipoEvento, data: l.data as string, descricao: (l.descricao as string | null) ?? null }));
  });
}

/** Quantos eventos de cada tipo aconteceram (ou estão marcados) no ano. */
export async function resumoEventosPorTipo(pool: pg.Pool, ctx: Contexto, ano: number): Promise<Record<TipoEvento, number>> {
  const eventos = await listarEventos(pool, ctx, ano);
  const resumo = Object.fromEntries(Object.keys(TIPOS_EVENTO).map((k) => [k, 0])) as Record<TipoEvento, number>;
  for (const e of eventos) resumo[e.tipo] += 1;
  return resumo;
}
