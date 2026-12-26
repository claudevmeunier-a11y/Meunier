import { createHash } from 'node:crypto';
import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import type { DocumentoCompleto } from './anexo';

/** Os documentos fiscais são do financeiro: só quem tem fiscal.ver enxerga. */

export type DocumentoGravado = DocumentoCompleto & {
  id: string;
  origem: 'email' | 'manual' | 'portal';
  origemReferencia: string;
  arquivoNome: string;
  arquivoSha256: string;
  arquivoBytes: number | null;
  /** Quando foi visto num e-mail à contabilidade. */
  repassadoEm: string | null;
};

export type ParaGravar = DocumentoCompleto & {
  origem: 'email' | 'manual' | 'portal';
  /** Onde achar o original: o identificador da mensagem, para o e-mail. */
  origemReferencia: string;
  arquivoNome: string;
  /** Conteúdo do anexo, para o hash que evita duplicata. */
  conteudo: Buffer;
  /** Texto extraído, guardado para busca e conferência. */
  texto: string;
  /**
   * Quando o documento foi encaminhado à contabilidade, se já foi. Uma vez
   * marcado, não volta a ficar vazio: a nota aparece primeiro na caixa de
   * entrada e só depois nos enviados, e as duas passagens gravam o mesmo
   * arquivo.
   */
  repassadoEm?: string;
};

/**
 * Quem grava: uma pessoa, conferida pela permissão, ou a rotina automática do
 * servidor, que não tem usuário e só vale com o módulo Financeiro ativo.
 */
export type Autor = Contexto | { organizacaoId: string; usuarioId: null; rotina: true };

export async function exigirRegistro(c: pg.PoolClient, autor: Autor): Promise<void> {
  if (!('rotina' in autor)) return exigir(c, autor, 'fiscal.registrar');
  const r = await c.query(`SELECT plataforma.modulo_ativo($1, 'financeiro') AS ativo`, [autor.organizacaoId]);
  if (!r.rows[0]?.ativo) throw new ErroAutorizacao('Módulo financeiro inativo');
}

/** Hash do anexo: é ele que impede o mesmo documento de entrar duas vezes. */
export function impressao(conteudo: Buffer): string {
  return createHash('sha256').update(conteudo).digest('hex');
}

/**
 * Grava um documento. O mesmo anexo gravado de novo não duplica: atualiza o que
 * a leitura entendeu, porque uma leitura melhor deve corrigir a anterior.
 */
export async function registrarDocumento(
  pool: pg.Pool,
  ctx: Autor,
  d: ParaGravar,
): Promise<{ id: string; novo: boolean }> {
  if (d.valor !== null && d.valor < 0) throw new ErroValidacao('valor do documento não pode ser negativo');
  const sha = impressao(d.conteudo);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigirRegistro(c, ctx);
    const r = await c.query(
      `INSERT INTO servicos.documentos_fiscais
         (organizacao_id, tipo, emitente_nome, emitente_cnpj, numero, serie, chave_acesso,
          emissao, vencimento, valor, competencia, origem, origem_referencia,
          arquivo_nome, arquivo_sha256, arquivo_bytes, texto, pendencia, criado_por, repassado_em)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       ON CONFLICT (organizacao_id, arquivo_sha256) DO UPDATE SET
         tipo = EXCLUDED.tipo, emitente_nome = EXCLUDED.emitente_nome,
         emitente_cnpj = EXCLUDED.emitente_cnpj, numero = EXCLUDED.numero, serie = EXCLUDED.serie,
         chave_acesso = EXCLUDED.chave_acesso, emissao = EXCLUDED.emissao,
         vencimento = EXCLUDED.vencimento, valor = EXCLUDED.valor,
         competencia = EXCLUDED.competencia, pendencia = EXCLUDED.pendencia,
         -- COALESCE na ordem certa: um repasse já registrado não se apaga
         -- quando a mesma nota é relida da caixa de entrada.
         repassado_em = COALESCE(servicos.documentos_fiscais.repassado_em, EXCLUDED.repassado_em)
       RETURNING id, (xmax = 0) AS novo`,
      [
        ctx.organizacaoId, d.tipo, d.emitenteNome, d.emitenteCnpj, d.numero, d.serie, d.chaveAcesso,
        d.emissao, d.vencimento, d.valor, d.competencia, d.origem, d.origemReferencia,
        d.arquivoNome, sha, d.conteudo.length, d.texto, d.pendencia, ctx.usuarioId ?? null,
        d.repassadoEm ?? null,
      ],
    );
    const { id, novo } = r.rows[0] as { id: string; novo: boolean };
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: novo ? 'documento_fiscal_registrado' : 'documento_fiscal_relido',
      alvoTipo: 'documento_fiscal',
      alvoId: id,
      dados: { emitente: d.emitenteNome, numero: d.numero, valor: d.valor, origem: d.origem },
    });
    return { id, novo };
  });
}

export type Filtro = { competencia?: string; pendentes?: boolean; limite?: number };

/** Lista os documentos, do mais recente para o mais antigo. */
export async function listarDocumentos(
  pool: pg.Pool,
  ctx: Contexto,
  filtro: Filtro = {},
): Promise<DocumentoGravado[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'fiscal.ver');
    const r = await c.query(
      `SELECT id, tipo, emitente_nome, emitente_cnpj, numero, serie, chave_acesso,
              emissao, vencimento, valor, competencia, origem, origem_referencia,
              arquivo_nome, arquivo_sha256, arquivo_bytes, pendencia, repassado_em
         FROM servicos.documentos_fiscais
        WHERE organizacao_id = $1
          AND ($2::date IS NULL OR competencia = $2)
          AND ($3::boolean IS NOT TRUE OR pendencia <> '')
        ORDER BY COALESCE(emissao, vencimento) DESC NULLS LAST, criado_em DESC
        LIMIT $4`,
      [ctx.organizacaoId, filtro.competencia ?? null, filtro.pendentes ?? false, filtro.limite ?? 500],
    );
    return r.rows.map((l) => ({
      id: l.id as string,
      tipo: l.tipo as DocumentoGravado['tipo'],
      emitenteNome: l.emitente_nome as string,
      emitenteCnpj: l.emitente_cnpj as string,
      numero: l.numero as string,
      serie: l.serie as string,
      chaveAcesso: l.chave_acesso as string,
      emissao: l.emissao ? (l.emissao as Date).toISOString().slice(0, 10) : null,
      vencimento: l.vencimento ? (l.vencimento as Date).toISOString().slice(0, 10) : null,
      valor: l.valor === null ? null : Number(l.valor),
      competencia: l.competencia ? (l.competencia as Date).toISOString().slice(0, 10) : null,
      origem: l.origem as DocumentoGravado['origem'],
      origemReferencia: l.origem_referencia as string,
      arquivoNome: l.arquivo_nome as string,
      arquivoSha256: l.arquivo_sha256 as string,
      arquivoBytes: l.arquivo_bytes === null ? null : Number(l.arquivo_bytes),
      pendencia: l.pendencia as string,
      repassadoEm: l.repassado_em === null ? null : new Date(l.repassado_em as string).toISOString(),
    }));
  });
}

export type ResumoCompetencia = {
  competencia: string;
  documentos: number;
  total: number;
  pendentes: number;
};

/** Total por competência, para conferir contra o demonstrativo da administradora. */
export async function resumoPorCompetencia(
  pool: pg.Pool,
  ctx: Contexto,
  meses = 12,
): Promise<ResumoCompetencia[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'fiscal.ver');
    const r = await c.query(
      `SELECT competencia, count(*)::int AS documentos,
              COALESCE(sum(valor), 0) AS total,
              count(*) FILTER (WHERE pendencia <> '')::int AS pendentes
         FROM servicos.documentos_fiscais
        WHERE organizacao_id = $1 AND competencia IS NOT NULL
        GROUP BY competencia ORDER BY competencia DESC LIMIT $2`,
      [ctx.organizacaoId, meses],
    );
    return r.rows.map((l) => ({
      competencia: (l.competencia as Date).toISOString().slice(0, 10),
      documentos: Number(l.documentos),
      total: Number(l.total),
      pendentes: Number(l.pendentes),
    }));
  });
}
