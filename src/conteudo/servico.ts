import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db.js';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros.js';
import { exigir, type Contexto } from '../autorizacao/permissoes.js';
import { registrar } from '../auditoria/registro.js';

/** Blocos editáveis do site. Qualquer outra chave é recusada. */
export const BLOCOS_CONTEUDO = ['apresentacao', 'contato', 'endereco', 'estrutura', 'servicos'] as const;
export type BlocoConteudo = (typeof BLOCOS_CONTEUDO)[number];

const LIMITE_BYTES = 50_000;

export type Versao = {
  id: string;
  chave: BlocoConteudo;
  dados: Record<string, unknown>;
  estado: 'rascunho' | 'em_revisao' | 'publicada' | 'arquivada';
  autorId: string;
  revisorId: string | null;
  criadoEm: Date;
  publicadoEm: Date | null;
};

function validar(chave: string, dados: unknown): asserts dados is Record<string, unknown> {
  if (!(BLOCOS_CONTEUDO as readonly string[]).includes(chave)) throw new ErroValidacao('Bloco de conteúdo desconhecido');
  if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) {
    throw new ErroValidacao('O conteúdo deve ser um objeto');
  }
  if (Buffer.byteLength(JSON.stringify(dados), 'utf8') > LIMITE_BYTES) {
    throw new ErroValidacao('Conteúdo acima do tamanho permitido');
  }
}

const mapear = (l: Record<string, any>): Versao => ({
  id: l.id,
  chave: l.chave,
  dados: l.dados,
  estado: l.estado,
  autorId: l.autor_id,
  revisorId: l.revisor_id,
  criadoEm: l.criado_em,
  publicadoEm: l.publicado_em,
});

/** Cria ou substitui o rascunho aberto de um bloco. Exige conteudo.editar. */
export async function salvarRascunho(
  pool: pg.Pool,
  ctx: Contexto,
  chave: string,
  dados: unknown,
): Promise<Versao> {
  validar(chave, dados);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.editar');
    // Um rascunho novo substitui o anterior ainda não publicado (que fica arquivado).
    await c.query(
      `UPDATE conteudo.versoes SET estado = 'arquivada'
        WHERE organizacao_id = $1 AND chave = $2 AND estado IN ('rascunho','em_revisao')`,
      [ctx.organizacaoId, chave],
    );
    const r = await c.query(
      `INSERT INTO conteudo.versoes (organizacao_id, chave, dados, estado, autor_id)
       VALUES ($1, $2, $3, 'rascunho', $4) RETURNING *`,
      [ctx.organizacaoId, chave, JSON.stringify(dados), ctx.usuarioId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId,
      acao: 'conteudo_rascunho_salvo', alvoTipo: 'conteudo', alvoId: r.rows[0].id, dados: { chave },
    });
    return mapear(r.rows[0]);
  });
}

/** Envia o rascunho para revisão. Exige conteudo.editar e que seja o próprio autor. */
export async function enviarParaRevisao(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.editar');
    const r = await c.query(
      `UPDATE conteudo.versoes SET estado = 'em_revisao'
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'rascunho' AND autor_id = $3`,
      [ctx.organizacaoId, versaoId, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Rascunho não encontrado ou não é seu');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId,
      acao: 'conteudo_enviado_revisao', alvoTipo: 'conteudo', alvoId: versaoId,
    });
  });
}

/**
 * Publica uma versão em revisão. Exige conteudo.publicar.
 * Quem escreveu a versão não pode publicá-la. A versão publicada anterior é arquivada.
 */
export async function publicar(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.publicar');
    const v = (
      await c.query(
        `SELECT chave, autor_id FROM conteudo.versoes WHERE organizacao_id = $1 AND id = $2 AND estado = 'em_revisao'`,
        [ctx.organizacaoId, versaoId],
      )
    ).rows[0];
    if (!v) throw new ErroValidacao('Versão não está em revisão');
    if (v.autor_id === ctx.usuarioId) throw new ErroAutorizacao('Quem escreveu o conteúdo não pode publicá-lo');

    await c.query(
      `UPDATE conteudo.versoes SET estado = 'arquivada'
        WHERE organizacao_id = $1 AND chave = $2 AND estado = 'publicada'`,
      [ctx.organizacaoId, v.chave],
    );
    await c.query(
      `UPDATE conteudo.versoes SET estado = 'publicada', revisor_id = $3, publicado_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, versaoId, ctx.usuarioId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId,
      acao: 'conteudo_publicado', alvoTipo: 'conteudo', alvoId: versaoId, dados: { chave: v.chave },
    });
  });
}

/** Devolve uma versão em revisão ao autor, como rascunho. Exige conteudo.publicar. */
export async function devolverParaRascunho(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.publicar');
    const r = await c.query(
      `UPDATE conteudo.versoes SET estado = 'rascunho'
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'em_revisao'`,
      [ctx.organizacaoId, versaoId],
    );
    if (!r.rowCount) throw new ErroValidacao('Versão não está em revisão');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId,
      acao: 'conteudo_devolvido', alvoTipo: 'conteudo', alvoId: versaoId,
    });
  });
}

/** Conteúdo publicado de um bloco (leitura pública do site). Retorna null se ainda não publicado. */
export async function conteudoPublicado(pool: pg.Pool, organizacaoId: string, chave: string): Promise<Record<string, unknown> | null> {
  validar(chave, {});
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT dados FROM conteudo.versoes WHERE organizacao_id = $1 AND chave = $2 AND estado = 'publicada'`,
      [organizacaoId, chave],
    );
    return r.rows[0]?.dados ?? null;
  });
}

/** Histórico completo de um bloco, mais recente primeiro. Exige conteudo.ver. */
export async function historico(pool: pg.Pool, ctx: Contexto, chave: string): Promise<Versao[]> {
  validar(chave, {});
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.ver');
    const r = await c.query(
      `SELECT * FROM conteudo.versoes WHERE organizacao_id = $1 AND chave = $2 ORDER BY criado_em DESC, id DESC`,
      [ctx.organizacaoId, chave],
    );
    return r.rows.map(mapear);
  });
}
