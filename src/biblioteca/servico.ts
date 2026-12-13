import { bloqueiaAutoPublicacao } from '../seguranca/politica';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

export const CATEGORIAS_BIBLIOTECA = [
  'estatuto_regulamentos', 'assembleias', 'transparencia', 'formularios',
  'obras_engenharia', 'meio_ambiente', 'manuais_orientacoes', 'memoria',
  'atas', 'regulamento_interno', 'decretos_leis',
] as const;
export type CategoriaBiblioteca = (typeof CATEGORIAS_BIBLIOTECA)[number];

export const LIMITE_BYTES_VERSAO = 20 * 1024 * 1024;

export type NovaVersao = {
  /** Se vazio, cria um documento novo na categoria informada. */
  documentoId?: string;
  categoria?: CategoriaBiblioteca;
  titulo?: string;
  nomeArquivo: string;
  dados: Buffer;
};

/**
 * Envia uma nova versão (ou um documento novo). A versão fica em rascunho até ser
 * publicada por outra pessoa. Exige biblioteca.enviar. Nunca sobrescreve versões antigas.
 */
export async function enviarVersao(pool: pg.Pool, ctx: Contexto, v: NovaVersao): Promise<{ documentoId: string; versaoId: string; numero: number }> {
  if (v.dados.length === 0 || v.dados.length > LIMITE_BYTES_VERSAO) throw new ErroValidacao('Arquivo vazio ou acima de 20 MB');
  const tipoMime = tipoDocumentoReal(v.dados);
  if (!tipoMime) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG, PNG ou WebP');

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.enviar');
    let documentoId = v.documentoId;
    if (!documentoId) {
      if (!v.categoria || !(CATEGORIAS_BIBLIOTECA as readonly string[]).includes(v.categoria)) throw new ErroValidacao('Categoria inválida');
      const titulo = (v.titulo ?? '').trim();
      if (titulo.length < 1 || titulo.length > 200) throw new ErroValidacao('Informe o título do documento (até 200 caracteres)');
      const r = await c.query(
        `INSERT INTO servicos.biblioteca_documentos (organizacao_id, categoria, titulo, criado_por)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [ctx.organizacaoId, v.categoria, titulo, ctx.usuarioId],
      );
      documentoId = r.rows[0].id as string;
    } else {
      const existe = (await c.query('SELECT 1 FROM servicos.biblioteca_documentos WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, documentoId])).rows[0];
      if (!existe) throw new ErroValidacao('Documento não encontrado nesta organização');
    }
    const numero = (
      await c.query(
        'SELECT COALESCE(MAX(numero), 0) + 1 AS n FROM servicos.biblioteca_versoes WHERE organizacao_id = $1 AND documento_id = $2',
        [ctx.organizacaoId, documentoId],
      )
    ).rows[0].n as number;
    const nome = v.nomeArquivo.trim().slice(0, 200) || 'documento';
    const versao = (
      await c.query(
        `INSERT INTO servicos.biblioteca_versoes
           (organizacao_id, documento_id, numero, nome_arquivo, tipo_mime, tamanho, dados, enviado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [ctx.organizacaoId, documentoId, numero, nome, tipoMime, v.dados.length, cifrarBytes(v.dados), ctx.usuarioId],
      )
    ).rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'biblioteca_versao_enviada', alvoTipo: 'biblioteca_versao', alvoId: versao, dados: { documento: documentoId, numero } });
    return { documentoId, versaoId: versao, numero };
  });
}

/**
 * Publica uma versão em rascunho. Exige biblioteca.publicar. Quem enviou a versão não
 * pode publicá-la (aprovação em dupla). A versão publicada anterior vai para arquivada.
 */
export async function publicarVersao(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.publicar');
    const v = (
      await c.query(
        `SELECT documento_id, enviado_por FROM servicos.biblioteca_versoes
          WHERE organizacao_id = $1 AND id = $2 AND estado = 'rascunho'`,
        [ctx.organizacaoId, versaoId],
      )
    ).rows[0];
    if (!v) throw new ErroValidacao('Versão não está em rascunho');
    if (bloqueiaAutoPublicacao(v.enviado_por, ctx.usuarioId)) throw new ErroAutorizacao('Quem enviou a versão não pode publicá-la');
    await c.query(
      `UPDATE servicos.biblioteca_versoes SET estado = 'arquivada'
        WHERE organizacao_id = $1 AND documento_id = $2 AND estado = 'publicada'`,
      [ctx.organizacaoId, v.documento_id],
    );
    await c.query(
      `UPDATE servicos.biblioteca_versoes SET estado = 'publicada', publicado_por = $3, publicado_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, versaoId, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'biblioteca_versao_publicada', alvoTipo: 'biblioteca_versao', alvoId: versaoId, dados: { documento: v.documento_id } });
  });
}

/** Lista documentos com a versão publicada atual (sem o conteúdo). Exige biblioteca.ver. */
export async function listarBiblioteca(pool: pg.Pool, ctx: Contexto, categoria?: CategoriaBiblioteca) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.ver');
    const r = await c.query(
      `SELECT d.id AS documento_id, d.categoria, d.titulo, v.id AS versao_id, v.numero, v.nome_arquivo, v.tipo_mime, v.tamanho, v.publicado_em
         FROM servicos.biblioteca_documentos d
         JOIN servicos.biblioteca_versoes v
           ON v.organizacao_id = d.organizacao_id AND v.documento_id = d.id AND v.estado = 'publicada'
        WHERE d.organizacao_id = $1 AND ($2::text IS NULL OR d.categoria = $2)
        ORDER BY d.categoria, d.titulo`,
      [ctx.organizacaoId, categoria ?? null],
    );
    return r.rows;
  });
}

/** Devolve o conteúdo decifrado de uma versão publicada. Exige biblioteca.ver. Registra o download. */
export async function baixarVersaoPublicada(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.ver');
    const v = (
      await c.query(
        `SELECT nome_arquivo, tipo_mime, dados FROM servicos.biblioteca_versoes
          WHERE organizacao_id = $1 AND id = $2 AND estado = 'publicada'`,
        [ctx.organizacaoId, versaoId],
      )
    ).rows[0];
    if (!v) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'biblioteca_versao_baixada', alvoTipo: 'biblioteca_versao', alvoId: versaoId });
    return { nome: v.nome_arquivo as string, tipo: v.tipo_mime as string, dados: decifrarBytes(v.dados as Buffer) };
  });
}

/** Todas as versões (inclusive rascunhos e arquivadas), sem conteúdo. Exige biblioteca.ver. */
export async function listarVersoesAdministracao(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.ver');
    const r = await c.query(
      `SELECT v.id AS versao_id, v.documento_id, d.titulo, d.categoria, v.numero, v.nome_arquivo, v.tamanho,
              v.estado, v.enviado_por, ue.email AS enviado_por_email, v.enviado_em,
              v.publicado_por, v.publicado_em
         FROM servicos.biblioteca_versoes v
         JOIN servicos.biblioteca_documentos d ON d.organizacao_id = v.organizacao_id AND d.id = v.documento_id
         JOIN identidade.usuarios ue ON ue.id = v.enviado_por
        WHERE v.organizacao_id = $1
        ORDER BY d.categoria, d.titulo, v.numero DESC`,
      [ctx.organizacaoId],
    );
    return r.rows;
  });
}

/** Documentos existentes da organização, para anexar nova versão. Exige biblioteca.ver. */
export async function listarDocumentosBiblioteca(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.ver');
    return (await c.query(
      'SELECT id, categoria, titulo FROM servicos.biblioteca_documentos WHERE organizacao_id = $1 ORDER BY titulo',
      [ctx.organizacaoId],
    )).rows;
  });
}

/** Conteúdo de qualquer versão, inclusive rascunho, para revisão interna. Exige biblioteca.ver e é auditado. */
export async function baixarVersaoAdministracao(pool: pg.Pool, ctx: Contexto, versaoId: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'biblioteca.ver');
    const v = (
      await c.query(
        'SELECT nome_arquivo, tipo_mime, dados FROM servicos.biblioteca_versoes WHERE organizacao_id = $1 AND id = $2',
        [ctx.organizacaoId, versaoId],
      )
    ).rows[0];
    if (!v) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'biblioteca_versao_baixada_admin', alvoTipo: 'biblioteca_versao', alvoId: versaoId });
    return { nome: v.nome_arquivo as string, tipo: v.tipo_mime as string, dados: decifrarBytes(v.dados as Buffer) };
  });
}
