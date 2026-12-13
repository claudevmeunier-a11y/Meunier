import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export const CHAVES_REGULAMENTO = { food_truck: 'Food Truck', areas_comuns: 'Áreas comuns' } as const;
export type ChaveRegulamento = keyof typeof CHAVES_REGULAMENTO;
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

export type RegulamentoInfo = { chave: ChaveRegulamento; arquivoNome: string; atualizadoEm: string };

/** Administração e gestor do sistema enviam ou trocam um regulamento (regulamentos.gerenciar). */
export async function salvarRegulamento(
  pool: pg.Pool, ctx: Contexto, p: { chave: string; arquivoNome: string; arquivo: Buffer },
): Promise<void> {
  if (!(p.chave in CHAVES_REGULAMENTO)) throw new ErroValidacao('Regulamento inválido');
  if (p.arquivo.length === 0) throw new ErroValidacao('Envie o arquivo do regulamento');
  if (p.arquivo.length > TAMANHO_MAXIMO) throw new ErroValidacao('O arquivo deve ter até 5 MB');
  if (p.arquivo.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ErroValidacao('O regulamento deve ser um PDF');
  const nome = p.arquivoNome.trim().slice(0, 200) || 'regulamento.pdf';
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'regulamentos.gerenciar');
    await c.query(
      `INSERT INTO servicos.regulamentos (organizacao_id, chave, arquivo_nome, arquivo, atualizado_por, atualizado_em)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (organizacao_id, chave) DO UPDATE
         SET arquivo_nome = EXCLUDED.arquivo_nome, arquivo = EXCLUDED.arquivo,
             atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
      [ctx.organizacaoId, p.chave, nome, p.arquivo, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'regulamento_salvo', alvoTipo: 'regulamento', alvoId: p.chave, dados: { arquivo: nome } });
  });
}

export async function infoRegulamento(pool: pg.Pool, organizacaoId: string, chave: string): Promise<RegulamentoInfo | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query('SELECT chave, arquivo_nome, to_char(atualizado_em, \'DD/MM/YYYY\') AS em FROM servicos.regulamentos WHERE organizacao_id = $1 AND chave = $2', [organizacaoId, chave]),
  );
  const l = r.rows[0];
  return l ? { chave: l.chave as ChaveRegulamento, arquivoNome: l.arquivo_nome as string, atualizadoEm: l.em as string } : null;
}

/** Lê o PDF. Quem pode ler depende da área (food_truck: food_truck.agendar; areas_comuns: portal.acessar). */
export async function lerRegulamento(pool: pg.Pool, ctx: Contexto, chave: string): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    if (chave === 'food_truck') await exigir(c, ctx, 'food_truck.agendar');
    else if (chave === 'areas_comuns') await exigir(c, ctx, 'portal.acessar');
    else throw new ErroValidacao('Regulamento inválido');
    const r = await c.query('SELECT arquivo_nome, arquivo FROM servicos.regulamentos WHERE organizacao_id = $1 AND chave = $2', [ctx.organizacaoId, chave]);
    const l = r.rows[0];
    return l ? { nome: l.arquivo_nome as string, dados: l.arquivo as Buffer } : null;
  });
}
