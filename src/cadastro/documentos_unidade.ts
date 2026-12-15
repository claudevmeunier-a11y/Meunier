import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

export const SETORES_UNIDADE = ['administrativo', 'obras', 'juridico'] as const;
export type SetorUnidade = (typeof SETORES_UNIDADE)[number];
export const LIMITE_BYTES_DOCUMENTO_UNIDADE = 20 * 1024 * 1024;

const permissaoDoSetor = (setor: string): string => {
  if (!(SETORES_UNIDADE as readonly string[]).includes(setor)) throw new ErroValidacao('Setor inválido');
  return `documentos_unidade.${setor}`;
};

/** Anexa um documento à unidade, no espaço do setor. Exige a permissão daquele setor. Cifrado. */
export async function anexarDocumentoUnidade(
  pool: pg.Pool,
  ctx: Contexto,
  d: { unidadeId: string; setor: string; nomeArquivo: string; dados: Buffer },
): Promise<string> {
  const permissao = permissaoDoSetor(d.setor);
  if (d.dados.length === 0 || d.dados.length > LIMITE_BYTES_DOCUMENTO_UNIDADE) throw new ErroValidacao('Arquivo vazio ou acima de 20 MB');
  const tipoMime = tipoDocumentoReal(d.dados);
  if (!tipoMime) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG, PNG ou WebP');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, permissao);
    const unidade = await c.query('SELECT 1 FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, d.unidadeId]);
    if (!unidade.rowCount) throw new ErroValidacao('Unidade não encontrada nesta organização');
    const id = (
      await c.query(
        `INSERT INTO cadastro.documentos_unidade (organizacao_id, unidade_id, setor, nome_arquivo, tipo_mime, tamanho, dados, enviado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [ctx.organizacaoId, d.unidadeId, d.setor, d.nomeArquivo.trim().slice(0, 200) || 'documento', tipoMime, d.dados.length, cifrarBytes(d.dados), ctx.usuarioId],
      )
    ).rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'documento_unidade_anexado', alvoTipo: 'unidade', alvoId: d.unidadeId, dados: { setor: d.setor } });
    return id;
  });
}

/** Responsável da unidade: vínculo ativo marcado como responsável pela administração no cadastro. */
async function ehResponsavelDaUnidade(c: pg.PoolClient, ctx: Contexto, unidadeId: string): Promise<boolean> {
  const r = await c.query(
    `SELECT 1 FROM cadastro.vinculos
      WHERE organizacao_id = $1 AND unidade_id = $2 AND usuario_id = $3 AND responsavel AND fim IS NULL`,
    [ctx.organizacaoId, unidadeId, ctx.usuarioId],
  );
  return Boolean(r.rowCount);
}

/** Lista os documentos de uma unidade apenas dos setores que a pessoa pode ver (sem conteúdo). */
export async function listarDocumentosUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const visiveis: string[] = [];
    const responsavel = await ehResponsavelDaUnidade(c, ctx, unidadeId);
    for (const setor of SETORES_UNIDADE) {
      if (setor === 'obras') {
        // Obras: só o responsável da unidade vê.
        if (responsavel) visiveis.push(setor);
        continue;
      }
      try {
        await exigir(c, ctx, permissaoDoSetor(setor));
        visiveis.push(setor);
      } catch {
        /* sem permissão para este setor: não aparece */
      }
    }
    if (visiveis.length === 0) return [];
    return (await c.query(
      `SELECT id, setor, nome_arquivo, tipo_mime, tamanho, enviado_em
         FROM cadastro.documentos_unidade
        WHERE organizacao_id = $1 AND unidade_id = $2 AND setor = ANY($3::text[])
        ORDER BY enviado_em DESC`,
      [ctx.organizacaoId, unidadeId, visiveis],
    )).rows;
  });
}

/** Conteúdo decifrado de um documento, somente com a permissão do próprio setor. Auditado. */
export async function baixarDocumentoUnidade(pool: pg.Pool, ctx: Contexto, id: string, modo: 'visualizar' | 'baixar' = 'baixar'): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const d = (
      await c.query('SELECT setor, unidade_id, nome_arquivo, tipo_mime, dados FROM cadastro.documentos_unidade WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, id])
    ).rows[0];
    if (!d) return null;
    if (d.setor === 'obras') {
      if (!(await ehResponsavelDaUnidade(c, ctx, d.unidade_id as string))) throw new ErroAutorizacao('Só o responsável da unidade pode ver este documento');
    } else {
      await exigir(c, ctx, permissaoDoSetor(d.setor));
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: modo === 'visualizar' ? 'documento_unidade_visualizado' : 'documento_unidade_baixado', alvoTipo: 'unidade', alvoId: d.unidade_id, dados: { setor: d.setor } });
    return { nome: d.nome_arquivo as string, tipo: d.tipo_mime as string, dados: decifrarBytes(d.dados as Buffer) };
  });
}
