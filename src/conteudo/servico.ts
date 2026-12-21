import { bloqueiaAutoPublicacao } from '../seguranca/politica';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

/** Blocos editáveis do site. Qualquer outra chave é recusada. */
export const BLOCOS_CONTEUDO = ['apresentacao', 'contato', 'endereco', 'estrutura', 'servicos', 'galeria'] as const;
export type BlocoConteudo = (typeof BLOCOS_CONTEUDO)[number];

const LIMITE_BYTES = 50_000;

/** Tipos de imagem aceitos, pela assinatura real do arquivo (não pelo nome). */
export function tipoImagemReal(dados: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (dados.length > 3 && dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg';
  if (dados.length > 8 && dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (dados.length > 12 && dados.subarray(0, 4).toString('ascii') === 'RIFF' && dados.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export const LIMITE_BYTES_IMAGEM = 3 * 1024 * 1024;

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
    if (bloqueiaAutoPublicacao(v.autor_id, ctx.usuarioId)) throw new ErroAutorizacao('Quem escreveu o conteúdo não pode publicá-lo');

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

/** Envia uma imagem para revisão (rascunho). Exige conteudo.editar. Aceita só JPEG, PNG ou WebP de até 3 MB. */
export async function enviarImagem(pool: pg.Pool, ctx: Contexto, d: { nome: string; dados: Buffer; legenda?: string }): Promise<string> {
  if (d.dados.length === 0 || d.dados.length > LIMITE_BYTES_IMAGEM) throw new ErroValidacao('Imagem vazia ou acima de 3 MB');
  const tipo = tipoImagemReal(d.dados);
  if (!tipo) throw new ErroValidacao('Formato não aceito. Use JPEG, PNG ou WebP');
  const nome = d.nome.trim().slice(0, 200) || 'imagem';
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.editar');
    const id = (
      await c.query(
        `INSERT INTO conteudo.imagens (organizacao_id, nome, tipo_mime, tamanho, dados, legenda, estado, autor_id)
         VALUES ($1, $2, $3, $4, $5, $6, 'rascunho', $7) RETURNING id`,
        [ctx.organizacaoId, nome, tipo, d.dados.length, d.dados, d.legenda?.trim().slice(0, 300) || null, ctx.usuarioId],
      )
    ).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'imagem_enviada', alvoTipo: 'imagem', alvoId: id });
    return id;
  });
}

/** Publica uma imagem em rascunho. Exige conteudo.publicar e que não seja de quem publica. */
export async function publicarImagem(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.publicar');
    const l = (await c.query(`SELECT autor_id FROM conteudo.imagens WHERE organizacao_id = $1 AND id = $2 AND estado = 'rascunho'`, [ctx.organizacaoId, id])).rows[0];
    if (!l) throw new ErroValidacao('Imagem não está em rascunho');
    if (bloqueiaAutoPublicacao(l.autor_id, ctx.usuarioId)) throw new ErroAutorizacao('Quem enviou a imagem não pode publicá-la');
    await c.query(
      `UPDATE conteudo.imagens SET estado = 'publicada', publicador_id = $3, publicado_em = now() WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'imagem_publicada', alvoTipo: 'imagem', alvoId: id });
  });
}

/** Lista imagens (sem o conteúdo binário). Exige conteudo.ver. */
export async function listarImagens(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'conteudo.ver');
    return (await c.query(
      'SELECT id, nome, tipo_mime, tamanho, legenda, estado, autor_id FROM conteudo.imagens WHERE organizacao_id = $1 ORDER BY criado_em DESC',
      [ctx.organizacaoId],
    )).rows as { id: string; nome: string; tipo_mime: string; tamanho: number; legenda: string | null; estado: string; autor_id: string }[];
  });
}

/** Imagem publicada para o site público. Nunca retorna rascunhos nem arquivadas. */
export async function imagemPublicada(pool: pg.Pool, organizacaoId: string, id: string): Promise<{ tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `SELECT tipo_mime, dados FROM conteudo.imagens WHERE organizacao_id = $1 AND id = $2 AND estado = 'publicada'`,
      [organizacaoId, id],
    );
    return r.rows[0] ? { tipo: r.rows[0].tipo_mime, dados: r.rows[0].dados } : null;
  });
}

/** Metadados apenas de fotos publicadas do site (sem transferir os binários). */
export async function fotosPublicadas(pool: pg.Pool, organizacaoId: string): Promise<{ id: string; principal: boolean }[]> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query<{ id: string; principal: boolean }>(
      `SELECT id, (lower(trim(coalesce(legenda, ''))) = 'portaria' OR lower(nome) LIKE 'portaria%') AS principal
        FROM conteudo.imagens WHERE organizacao_id = $1 AND estado = 'publicada'
        ORDER BY principal DESC, publicado_em DESC NULLS LAST, id LIMIT 8`, [organizacaoId],
    );
    return r.rows;
  });
}
