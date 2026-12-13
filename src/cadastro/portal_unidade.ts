import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao } from '../nucleo/erros';

export type Aviso = { quando: Date; titulo: string; texto: string };

async function ehResponsavel(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<boolean> {
  const r = await c.query(
    'SELECT 1 FROM cadastro.vinculos WHERE organizacao_id = $1 AND unidade_id = $2 AND usuario_id = $3 AND responsavel AND fim IS NULL',
    [ctx.organizacaoId, unidadeId, ctx.usuarioId],
  );
  return Boolean(r.rowCount);
}

/**
 * Notificações da pessoa: comunicados publicados, respostas às suas solicitações e,
 * se for responsável de unidade, avisos de cadastro da unidade. Exige portal.acessar.
 */
export async function notificacoesDoPortal(pool: pg.Pool, ctx: Contexto): Promise<Aviso[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const avisos: Aviso[] = [];

    const comunicados = (await c.query(
      `SELECT titulo, corpo, publicado_em FROM comunicacao.comunicados
        WHERE organizacao_id = $1 AND estado = 'publicado'
        ORDER BY publicado_em DESC LIMIT 20`,
      [ctx.organizacaoId],
    )).rows;
    for (const x of comunicados) avisos.push({ quando: x.publicado_em, titulo: `Comunicado: ${x.titulo}`, texto: x.corpo });

    const respostas = (await c.query(
      `SELECT titulo, resposta, respondido_em FROM servicos.ocorrencias
        WHERE organizacao_id = $1 AND criado_por = $2 AND resposta IS NOT NULL
        ORDER BY respondido_em DESC LIMIT 20`,
      [ctx.organizacaoId, ctx.usuarioId],
    )).rows;
    for (const x of respostas) avisos.push({ quando: x.respondido_em, titulo: `Resposta: ${x.titulo}`, texto: x.resposta });

    const unidades = (await c.query(
      'SELECT unidade_id FROM cadastro.vinculos WHERE organizacao_id = $1 AND usuario_id = $2 AND responsavel AND fim IS NULL',
      [ctx.organizacaoId, ctx.usuarioId],
    )).rows.map((r) => r.unidade_id as string);
    if (unidades.length) {
      const itens = (await c.query(
        `SELECT categoria, dados, estado, validado_em, saida_solicitada_em, encerrado_em FROM cadastro.ficha_itens
          WHERE organizacao_id = $1 AND unidade_id = ANY($2::uuid[])
            AND (validado_em IS NOT NULL OR encerrado_em IS NOT NULL)
          ORDER BY COALESCE(encerrado_em, validado_em) DESC LIMIT 20`,
        [ctx.organizacaoId, unidades],
      )).rows;
      for (const x of itens) {
        const nome = (x.dados?.nome as string | undefined) ?? 'item da ficha';
        if (x.encerrado_em) avisos.push({ quando: x.encerrado_em, titulo: 'Cadastro: saída registrada', texto: `${nome} saiu da unidade.` });
        else avisos.push({ quando: x.validado_em, titulo: 'Cadastro: validado', texto: `${nome} foi validado no cadastro da unidade.` });
      }
    }

    return avisos.sort((a, b) => b.quando.getTime() - a.quando.getTime());
  });
}

/** Histórico da unidade para o responsável: pessoas, cadastro, documentos, pedidos e alterações. */
export async function historicoDoResponsavel(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<Aviso[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    if (!(await ehResponsavel(c, ctx, unidadeId))) throw new ErroAutorizacao('Só o responsável da unidade vê o histórico');
    const avisos: Aviso[] = [];

    const vinculos = (await c.query(
      `SELECT v.tipo, v.inicio, v.fim, u.nome FROM cadastro.vinculos v
         JOIN identidade.usuarios u ON u.id = v.usuario_id
        WHERE v.organizacao_id = $1 AND v.unidade_id = $2`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    for (const v of vinculos) {
      avisos.push({ quando: new Date(v.inicio), titulo: 'Entrada na unidade', texto: `${v.nome ?? 'Pessoa'} (${v.tipo})` });
      if (v.fim) avisos.push({ quando: new Date(v.fim), titulo: 'Saída da unidade', texto: `${v.nome ?? 'Pessoa'} (${v.tipo})` });
    }

    const itens = (await c.query(
      `SELECT categoria, dados, criado_em, validado_em, encerrado_em FROM cadastro.ficha_itens
        WHERE organizacao_id = $1 AND unidade_id = $2`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    for (const x of itens) {
      const nome = `${x.categoria}: ${(x.dados?.nome as string | undefined) ?? ''}`.trim();
      avisos.push({ quando: x.criado_em, titulo: 'Cadastro incluído', texto: nome });
      if (x.validado_em) avisos.push({ quando: x.validado_em, titulo: 'Cadastro validado', texto: nome });
      if (x.encerrado_em) avisos.push({ quando: x.encerrado_em, titulo: 'Cadastro: saída', texto: nome });
    }

    const docs = (await c.query(
      `SELECT setor, nome_arquivo, enviado_em FROM cadastro.documentos_unidade
        WHERE organizacao_id = $1 AND unidade_id = $2`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    for (const d of docs) avisos.push({ quando: d.enviado_em, titulo: 'Documento anexado', texto: `${d.nome_arquivo} (${d.setor})` });

    const pedidos = (await c.query(
      `SELECT titulo, tipo, estado, criado_em FROM servicos.ocorrencias
        WHERE organizacao_id = $1 AND criado_por = $2`,
      [ctx.organizacaoId, ctx.usuarioId],
    )).rows;
    for (const p of pedidos) avisos.push({ quando: p.criado_em, titulo: `Pedido aberto: ${p.titulo}`, texto: `${p.tipo} · ${p.estado}` });

    const alteracoes = (await c.query(
      `SELECT campo, valor_anterior, valor_novo, alterado_em FROM cadastro.unidade_historico
        WHERE organizacao_id = $1 AND unidade_id = $2`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    for (const a of alteracoes) avisos.push({ quando: a.alterado_em, titulo: `Dados alterados: ${a.campo}`, texto: `${a.valor_anterior ?? '—'} → ${a.valor_novo ?? '—'}` });

    return avisos.sort((a, b) => b.quando.getTime() - a.quando.getTime());
  });
}
