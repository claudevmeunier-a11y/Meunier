import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

const novoProtocolo = (prefixo: string) => {
  const ano = new Date().getFullYear();
  return `${prefixo}-${ano}-${randomBytes(3).toString('hex').toUpperCase()}`;
};

const hoje = () => new Date().toISOString().slice(0, 10);

/** Morador registra comunicado de saída de um vínculo próprio ativo. Exige portal.acessar. */
export async function registrarComunicadoSaida(
  pool: pg.Pool,
  ctx: Contexto,
  d: { vinculoId: string; dataSaida: string },
): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dataSaida)) throw new ErroValidacao('Data de saída inválida');
  if (d.dataSaida < hoje()) throw new ErroValidacao('A data de saída não pode ser no passado');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const v = (
      await c.query(
        'SELECT id FROM cadastro.vinculos WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND fim IS NULL',
        [ctx.organizacaoId, d.vinculoId, ctx.usuarioId],
      )
    ).rows[0];
    if (!v) throw new ErroValidacao('Vínculo não encontrado ou não é seu');
    const protocolo = novoProtocolo('SAI');
    const id = (
      await c.query(
        `INSERT INTO servicos.comunicados_saida (organizacao_id, protocolo, usuario_id, vinculo_id, data_saida, estado)
         VALUES ($1, $2, $3, $4, $5, 'aguardando_validacao') RETURNING id`,
        [ctx.organizacaoId, protocolo, ctx.usuarioId, d.vinculoId, d.dataSaida],
      )
    ).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_saida_registrado', alvoTipo: 'comunicado_saida', alvoId: id });
    return protocolo;
  });
}

/** Pedidos de saída da própria pessoa. */
export async function meusComunicadosSaida(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      'SELECT protocolo, data_saida::text AS data_saida, estado, motivo_recusa FROM servicos.comunicados_saida WHERE organizacao_id = $1 AND usuario_id = $2 ORDER BY criado_em DESC',
      [ctx.organizacaoId, ctx.usuarioId],
    );
    return r.rows as { protocolo: string; data_saida: string; estado: string; motivo_recusa: string | null }[];
  });
}

/** Fila de comunicados de saída. Exige servicos.decidir. */
export async function filaComunicadosSaida(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT s.id, s.protocolo, s.data_saida::text AS data_saida, s.estado, v.tipo AS vinculo_tipo, u.identificador
         FROM servicos.comunicados_saida s
         JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        WHERE s.organizacao_id = $1 AND s.estado = 'aguardando_validacao'
        ORDER BY s.criado_em`,
      [ctx.organizacaoId],
    );
    return r.rows as { id: string; protocolo: string; data_saida: string; estado: string; vinculo_tipo: string; identificador: string }[];
  });
}

/**
 * Valida ou recusa um comunicado de saída. Ao validar, encerra o vínculo de ocupação
 * (morador ou locatário) na data de saída. Vínculo de proprietário nunca é encerrado aqui.
 */
export async function decidirComunicadoSaida(
  pool: pg.Pool,
  ctx: Contexto,
  id: string,
  decisao: 'validado' | 'recusado',
  motivo?: string,
): Promise<void> {
  if (decisao === 'recusado' && !motivo?.trim()) throw new ErroValidacao('Informe o motivo da recusa');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const s = (
      await c.query(
        `SELECT s.vinculo_id, s.data_saida, v.tipo FROM servicos.comunicados_saida s
           JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
          WHERE s.organizacao_id = $1 AND s.id = $2 AND s.estado = 'aguardando_validacao'`,
        [ctx.organizacaoId, id],
      )
    ).rows[0];
    if (!s) throw new ErroValidacao('Pedido não está aguardando validação');
    await c.query(
      `UPDATE servicos.comunicados_saida SET estado = $3, decidido_por = $4, decidido_em = now(), motivo_recusa = $5
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, decisao, ctx.usuarioId, decisao === 'recusado' ? motivo!.trim() : null],
    );
    if (decisao === 'validado' && s.tipo !== 'proprietario') {
      await c.query(
        'UPDATE cadastro.vinculos SET fim = $3 WHERE organizacao_id = $1 AND id = $2 AND fim IS NULL',
        [ctx.organizacaoId, s.vinculo_id, s.data_saida],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `comunicado_saida_${decisao}`, alvoTipo: 'comunicado_saida', alvoId: id });
  });
}

export type PedidoMudanca = { nome: string; email: string; telefone?: string; unidade: string; dataPrevista: string };

/** Pedido público de autorização de mudança. Não exige login e nunca é aprovado automaticamente. */
export async function solicitarAutorizacaoMudanca(pool: pg.Pool, organizacaoId: string, p: PedidoMudanca): Promise<string> {
  const nome = p.nome?.trim() ?? '';
  const email = p.email?.trim().toLowerCase() ?? '';
  const unidade = p.unidade?.trim() ?? '';
  if (nome.length < 2 || nome.length > 120) throw new ErroValidacao('Informe o nome completo');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ErroValidacao('E-mail inválido');
  if (!unidade || unidade.length > 40) throw new ErroValidacao('Informe a unidade (identificador)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dataPrevista)) throw new ErroValidacao('Data prevista inválida');
  const protocolo = novoProtocolo('MUD');
  return comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query(
      `INSERT INTO servicos.autorizacoes_mudanca (organizacao_id, protocolo, nome, email, telefone, unidade_identificador, data_prevista, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'aberta')`,
      [organizacaoId, protocolo, nome, email, p.telefone?.trim() || null, unidade, p.dataPrevista],
    );
    await registrar(c, { organizacaoId, acao: 'autorizacao_mudanca_solicitada', alvoTipo: 'autorizacao_mudanca', alvoId: protocolo });
    return protocolo;
  });
}

/** Fila de autorizações de mudança. Exige servicos.decidir. */
export async function filaAutorizacoesMudanca(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT id, protocolo, nome, email, unidade_identificador, data_prevista::text AS data_prevista, estado, criado_em
         FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 ORDER BY criado_em DESC`,
      [ctx.organizacaoId],
    );
    return r.rows as { id: string; protocolo: string; nome: string; email: string; unidade_identificador: string; data_prevista: string; estado: string }[];
  });
}

/** Decide uma autorização de mudança. Exige servicos.decidir. */
export async function decidirAutorizacaoMudanca(
  pool: pg.Pool,
  ctx: Contexto,
  id: string,
  decisao: 'aprovada' | 'recusada',
  motivo?: string,
): Promise<void> {
  if (decisao === 'recusada' && !motivo?.trim()) throw new ErroValidacao('Informe o motivo da recusa');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `UPDATE servicos.autorizacoes_mudanca SET estado = $3, decidido_por = $4, decidido_em = now(), motivo = $5
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'aberta'`,
      [ctx.organizacaoId, id, decisao, ctx.usuarioId, decisao === 'recusada' ? motivo!.trim() : null],
    );
    if (!r.rowCount) throw new ErroValidacao('Pedido não está aberto');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `autorizacao_mudanca_${decisao}`, alvoTipo: 'autorizacao_mudanca', alvoId: id });
  });
}
