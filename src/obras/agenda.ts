/**
 * Agenda de vistorias do Setor de Obras: obras, reformas e casas desabitadas com visita semanal.
 * A visita é registrada em um passo: sem pendência, ou com pendência (abre a orientação verbal).
 */
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { dataValida, somarDias } from '../painel/datas';
import { somarDiasUteis } from './calendario';
import { orientarEm, type Anexo } from './fiscalizacao';

export const TIPOS_LOCAL = { obra: 'Obra', reforma: 'Reforma', desabitada: 'Casa desabitada' } as const;
export type TipoLocal = keyof typeof TIPOS_LOCAL;
export type Local = { unidadeId: string; unidade: string; tipo: TipoLocal; proximaEm: string; ultimaEm: string | null; ultimoResultado: 'sem_pendencia' | 'com_pendencia' | null };

const UUID = /^[0-9a-f-]{36}$/i;
/** Uma semana depois; se cair em dia sem expediente, o primeiro dia útil seguinte. */
export const proximaVisita = (data: string) => somarDiasUteis(somarDias(data, 6), 1);

export async function painelAgenda(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'obras.processos');
    const locais = (await c.query(
      `SELECT l.unidade_id AS "unidadeId", l.unidade_identificador AS unidade, l.tipo, l.proxima_em::text AS "proximaEm",
              v.data::text AS "ultimaEm", v.resultado AS "ultimoResultado"
         FROM servicos.vistorias_locais l
         LEFT JOIN LATERAL (SELECT data, resultado FROM servicos.vistorias v
              WHERE v.organizacao_id = l.organizacao_id AND v.unidade_id = l.unidade_id ORDER BY v.id DESC LIMIT 1) v ON true
        WHERE l.organizacao_id = $1 AND l.ativo ORDER BY l.proxima_em, l.unidade_identificador`, [ctx.organizacaoId])).rows as Local[];
    const unidades = (await c.query(
      `SELECT u.id, u.identificador FROM cadastro.unidades u WHERE u.organizacao_id = $1 AND u.desativada_em IS NULL
          AND NOT EXISTS (SELECT 1 FROM servicos.vistorias_locais l WHERE l.organizacao_id = u.organizacao_id AND l.unidade_id = u.id AND l.ativo)
        ORDER BY u.identificador`, [ctx.organizacaoId])).rows as { id: string; identificador: string }[];
    const infracoes = (await c.query(
      `SELECT codigo, titulo FROM servicos.infracoes_catalogo WHERE organizacao_id = $1 AND codigo LIKE 'OB-%' ORDER BY codigo`,
      [ctx.organizacaoId])).rows as { codigo: string; titulo: string }[];
    return { locais, unidades, infracoes };
  });
}

export async function incluirNaAgenda(pool: pg.Pool, ctx: Contexto, v: { unidadeId: string; tipo: string; data: string }, hoje: string): Promise<void> {
  if (!UUID.test(v.unidadeId)) throw new ErroValidacao('Escolha a unidade');
  if (!Object.hasOwn(TIPOS_LOCAL, v.tipo)) throw new ErroValidacao('Escolha o tipo');
  if (!dataValida(v.data) || v.data < hoje) throw new ErroValidacao('Informe a data da próxima visita, a partir de hoje');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'obras.processos');
    const unidade = (await c.query('SELECT identificador FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2 AND desativada_em IS NULL',
      [ctx.organizacaoId, v.unidadeId])).rows[0];
    if (!unidade) throw new ErroValidacao('Unidade não encontrada');
    await c.query(
      `INSERT INTO servicos.vistorias_locais (organizacao_id, unidade_id, unidade_identificador, tipo, proxima_em, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (organizacao_id, unidade_id) DO UPDATE SET tipo = EXCLUDED.tipo, proxima_em = EXCLUDED.proxima_em, ativo = true`,
      [ctx.organizacaoId, v.unidadeId, unidade.identificador, v.tipo, v.data, ctx.usuarioId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'vistoria_agendada', alvoTipo: 'unidade', alvoId: v.unidadeId, dados: { tipo: v.tipo, data: v.data } });
  });
}

/** Trava o local na agenda, para dois toques seguidos não registrarem a mesma visita. */
async function localDaVisita(c: pg.PoolClient, ctx: Contexto, unidadeId: string, hoje: string): Promise<void> {
  await exigir(c, ctx, 'obras.processos');
  const local = await c.query('SELECT 1 FROM servicos.vistorias_locais WHERE organizacao_id = $1 AND unidade_id = $2 AND ativo FOR UPDATE',
    [ctx.organizacaoId, unidadeId]);
  if (!local.rowCount) throw new ErroValidacao('Unidade fora da agenda');
  const feita = await c.query('SELECT 1 FROM servicos.vistorias WHERE organizacao_id = $1 AND unidade_id = $2 AND data = $3',
    [ctx.organizacaoId, unidadeId, hoje]);
  if (feita.rowCount) throw new ErroValidacao('A visita de hoje já foi registrada');
}

async function concluirVisita(c: pg.PoolClient, ctx: Contexto, unidadeId: string, hoje: string, fiscalizacaoId: string | null): Promise<void> {
  const resultado = fiscalizacaoId ? 'com_pendencia' : 'sem_pendencia';
  await c.query('INSERT INTO servicos.vistorias (organizacao_id, unidade_id, data, resultado, fiscalizacao_id, usuario_id) VALUES ($1, $2, $3, $4, $5, $6)',
    [ctx.organizacaoId, unidadeId, hoje, resultado, fiscalizacaoId, ctx.usuarioId]);
  await c.query('UPDATE servicos.vistorias_locais SET proxima_em = $3 WHERE organizacao_id = $1 AND unidade_id = $2',
    [ctx.organizacaoId, unidadeId, proximaVisita(hoje)]);
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'vistoria_registrada', alvoTipo: 'unidade', alvoId: unidadeId, dados: { resultado } });
}

export async function visitaSemPendencia(pool: pg.Pool, ctx: Contexto, unidadeId: string, hoje: string): Promise<void> {
  if (!UUID.test(unidadeId)) throw new ErroValidacao('Unidade fora da agenda');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await localDaVisita(c, ctx, unidadeId, hoje);
    await concluirVisita(c, ctx, unidadeId, hoje, null);
  });
}

export async function visitaComPendencia(pool: pg.Pool, ctx: Contexto, v: { unidadeId: string; codigo: string; descricao: string; anexo?: Anexo }, hoje: string): Promise<void> {
  if (!UUID.test(v.unidadeId)) throw new ErroValidacao('Unidade fora da agenda');
  if (!v.codigo.startsWith('OB-')) throw new ErroValidacao('Escolha a infração de obra');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await localDaVisita(c, ctx, v.unidadeId, hoje);
    const caso = await orientarEm(c, ctx, { ...v, data: hoje }, hoje);
    await concluirVisita(c, ctx, v.unidadeId, hoje, caso);
  });
}

/** Obra concluída ou casa ocupada: sai da agenda; o histórico fica. */
export async function retirarDaAgenda(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<void> {
  if (!UUID.test(unidadeId)) throw new ErroValidacao('Unidade fora da agenda');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'obras.processos');
    const r = await c.query('UPDATE servicos.vistorias_locais SET ativo = false WHERE organizacao_id = $1 AND unidade_id = $2 AND ativo',
      [ctx.organizacaoId, unidadeId]);
    if (!r.rowCount) throw new ErroValidacao('Unidade fora da agenda');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'vistoria_encerrada', alvoTipo: 'unidade', alvoId: unidadeId });
  });
}
