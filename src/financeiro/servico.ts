import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { COMPETENCIA, validarDemonstrativo, type DadosDemonstrativo, type Demonstrativo } from './modelo';

const dia1 = (competencia: string): string => {
  if (!COMPETENCIA.test(competencia)) throw new ErroValidacao('Competência inválida (use AAAA-MM)');
  return `${competencia}-01`;
};

/** Meses publicados, do mais antigo ao mais recente (até 24). Exige portal.acessar. */
export async function listarDemonstrativosPublicados(pool: pg.Pool, ctx: Contexto): Promise<Demonstrativo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT to_char(competencia, 'YYYY-MM') AS competencia, dados
         FROM servicos.demonstrativos_financeiros
        WHERE organizacao_id = $1 AND situacao = 'publicado'
        ORDER BY servicos.demonstrativos_financeiros.competencia DESC LIMIT 24`,
      [ctx.organizacaoId],
    );
    return r.rows.map((l) => ({ competencia: l.competencia as string, ...(l.dados as DadosDemonstrativo) })).reverse();
  });
}

/** Registra ou corrige o rascunho de um mês. Exige financeiro.lancar. Mês publicado não é sobrescrito. */
export async function registrarDemonstrativo(pool: pg.Pool, ctx: Contexto, competencia: string, entrada: unknown): Promise<void> {
  const data = dia1(competencia);
  const dados = validarDemonstrativo(entrada);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'financeiro.lancar');
    const r = await c.query(
      `INSERT INTO servicos.demonstrativos_financeiros AS d (organizacao_id, competencia, dados, registrado_por)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (organizacao_id, competencia) DO UPDATE
          SET dados = EXCLUDED.dados, registrado_por = EXCLUDED.registrado_por, registrado_em = now()
        WHERE d.situacao = 'rascunho'`,
      [ctx.organizacaoId, data, JSON.stringify(dados), ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Este mês já foi publicado');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'demonstrativo_registrado', alvoTipo: 'demonstrativo', alvoId: competencia });
  });
}

/** Libera o mês para os moradores. Exige financeiro.aprovar_fechamento (quem lança não publica). */
export async function publicarDemonstrativo(pool: pg.Pool, ctx: Contexto, competencia: string): Promise<void> {
  const data = dia1(competencia);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'financeiro.aprovar_fechamento');
    const r = await c.query(
      `UPDATE servicos.demonstrativos_financeiros SET situacao = 'publicado', publicado_por = $3, publicado_em = now()
        WHERE organizacao_id = $1 AND competencia = $2 AND situacao = 'rascunho'`,
      [ctx.organizacaoId, data, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Não há rascunho deste mês para publicar');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'demonstrativo_publicado', alvoTipo: 'demonstrativo', alvoId: competencia });
  });
}
