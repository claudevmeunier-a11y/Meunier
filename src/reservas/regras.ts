import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** Anexa o PDF de regras de uso ao espaço. Só PDF real, até 5 MB. Exige reservas.gerenciar. */
export async function salvarRegrasEspaco(pool: pg.Pool, ctx: Contexto, espacoId: string, nome: string, arquivo: Buffer): Promise<void> {
  if (arquivo.length === 0) throw new ErroValidacao('Envie o arquivo das regras de uso');
  if (arquivo.length > TAMANHO_MAXIMO) throw new ErroValidacao('O arquivo deve ter até 5 MB');
  if (arquivo.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ErroValidacao('As regras de uso devem ser um PDF');
  const nomeLimpo = nome.trim().slice(0, 200) || 'regras-de-uso.pdf';
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.gerenciar');
    const r = await c.query(
      'UPDATE reservas.espacos SET regras_nome = $3, regras_pdf = $4 WHERE organizacao_id = $1 AND id = $2 RETURNING id',
      [ctx.organizacaoId, espacoId, nomeLimpo, arquivo],
    );
    if (!r.rows[0]) throw new ErroValidacao('Espaço não encontrado');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'espaco_regras_enviadas', alvoTipo: 'espaco', alvoId: espacoId, dados: {} });
  });
}

/** Lê o PDF de regras do espaço para quem pode ver reservas. */
export async function lerRegrasEspaco(pool: pg.Pool, ctx: Contexto, espacoId: string): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.ver');
    const r = await c.query('SELECT regras_nome, regras_pdf FROM reservas.espacos WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, espacoId]);
    const linha = r.rows[0];
    if (!linha || !linha.regras_pdf) return null;
    return { nome: linha.regras_nome as string, dados: linha.regras_pdf as Buffer };
  });
}
