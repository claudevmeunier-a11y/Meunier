import { bloqueiaAutoPublicacao } from '../seguranca/politica';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export type Comunicado = {
  id: string;
  titulo: string;
  corpo: string;
  estado: 'rascunho' | 'publicado' | 'arquivado';
  autorId: string;
  publicadorId: string | null;
  publicadoEm: Date | null;
};

const mapear = (l: Record<string, any>): Comunicado => ({
  id: l.id,
  titulo: l.titulo,
  corpo: l.corpo,
  estado: l.estado,
  autorId: l.autor_id,
  publicadorId: l.publicador_id,
  publicadoEm: l.publicado_em,
});

function validar(titulo: string, corpo: string): void {
  if (!titulo.trim() || titulo.length > 200) throw new ErroValidacao('Título obrigatório, com até 200 caracteres');
  if (!corpo.trim() || corpo.length > 20000) throw new ErroValidacao('Texto obrigatório, com até 20.000 caracteres');
}

/** Cria um comunicado em rascunho. Exige comunicados.editar. */
export async function criarComunicado(pool: pg.Pool, ctx: Contexto, dados: { titulo: string; corpo: string }): Promise<string> {
  validar(dados.titulo, dados.corpo);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'comunicados.editar');
    const id = (
      await c.query(
        `INSERT INTO comunicacao.comunicados (organizacao_id, titulo, corpo, estado, autor_id)
         VALUES ($1, $2, $3, 'rascunho', $4) RETURNING id`,
        [ctx.organizacaoId, dados.titulo.trim(), dados.corpo.trim(), ctx.usuarioId],
      )
    ).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_criado', alvoTipo: 'comunicado', alvoId: id });
    return id;
  });
}

/** Publica um rascunho. Exige comunicados.publicar e que não seja escrito por quem publica. */
export async function publicarComunicado(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'comunicados.publicar');
    const linha = (
      await c.query(`SELECT autor_id FROM comunicacao.comunicados WHERE organizacao_id = $1 AND id = $2 AND estado = 'rascunho'`, [ctx.organizacaoId, id])
    ).rows[0];
    if (!linha) throw new ErroValidacao('Comunicado não está em rascunho');
    if (bloqueiaAutoPublicacao(linha.autor_id, ctx.usuarioId)) throw new ErroAutorizacao('Quem escreveu o comunicado não pode publicá-lo');
    await c.query(
      `UPDATE comunicacao.comunicados SET estado = 'publicado', publicador_id = $3, publicado_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_publicado', alvoTipo: 'comunicado', alvoId: id });
  });
}

/** Comunicados publicados, para moradores. Exige portal.acessar (com o módulo portal_morador ativo). */
export async function listarPublicados(pool: pg.Pool, ctx: Contexto): Promise<Comunicado[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT * FROM comunicacao.comunicados WHERE organizacao_id = $1 AND estado = 'publicado' ORDER BY publicado_em DESC`,
      [ctx.organizacaoId],
    );
    return r.rows.map(mapear);
  });
}

/** Todos os comunicados, para a administração. Exige comunicados.editar. */
export async function listarTodos(pool: pg.Pool, ctx: Contexto): Promise<Comunicado[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'comunicados.editar');
    const r = await c.query(`SELECT * FROM comunicacao.comunicados WHERE organizacao_id = $1 ORDER BY criado_em DESC`, [ctx.organizacaoId]);
    return r.rows.map(mapear);
  });
}
