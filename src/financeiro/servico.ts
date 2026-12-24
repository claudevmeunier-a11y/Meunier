import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { COMPETENCIA, validarDemonstrativo, type DadosDemonstrativo, type Demonstrativo } from './modelo';
import { CENTROS_CUSTO, DE_PARA, ORIGENS_RECURSO, PLANO_CONTAS, type ContaPlano, type LinhaDePara } from './plano';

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

export type DemonstrativoAdmin = Demonstrativo & { situacao: 'rascunho' | 'publicado'; registradoEm: string; publicadoEm: string | null };

/** Todos os meses, publicados ou não, do mais recente ao mais antigo. Exige financeiro.ver. */
export async function listarDemonstrativos(pool: pg.Pool, ctx: Contexto): Promise<DemonstrativoAdmin[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'financeiro.ver');
    const r = await c.query(
      `SELECT to_char(competencia, 'YYYY-MM') AS competencia, situacao, dados,
              to_char(registrado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS registrado_em,
              to_char(publicado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS publicado_em
         FROM servicos.demonstrativos_financeiros
        WHERE organizacao_id = $1
        ORDER BY competencia DESC`,
      [ctx.organizacaoId],
    );
    return r.rows.map((l) => ({
      competencia: l.competencia as string,
      situacao: l.situacao as 'rascunho' | 'publicado',
      registradoEm: l.registrado_em as string,
      publicadoEm: (l.publicado_em as string | null) ?? null,
      ...(l.dados as DadosDemonstrativo),
    }));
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

/** Tabelas de referência da classificação. Se o banco ainda não tiver carga, vale a estrutura do repositório. */
export async function carregarReferencia(pool: pg.Pool, ctx: Contexto): Promise<{ plano: ContaPlano[]; dePara: LinhaDePara[] }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await c.query(
      `SELECT codigo, nome, bloco, agrupamento, observacao FROM servicos.plano_contas WHERE organizacao_id = $1 AND ativo ORDER BY codigo`,
      [ctx.organizacaoId],
    );
    const d = await c.query(
      `SELECT conta_origem, codigo_destino, centro_custo_padrao, observacao FROM servicos.de_para_contas WHERE organizacao_id = $1`,
      [ctx.organizacaoId],
    );
    if (p.rowCount === 0 || d.rowCount === 0) return { plano: PLANO_CONTAS, dePara: DE_PARA };
    return {
      plano: p.rows.map((l) => ({ codigo: l.codigo as string, nome: l.nome as string, bloco: l.bloco as ContaPlano['bloco'], agrupamento: l.agrupamento as string, observacao: l.observacao as string })),
      dePara: d.rows.map((l) => ({ contaOrigem: l.conta_origem as string, codigoDestino: l.codigo_destino as string, centroCustoPadrao: l.centro_custo_padrao as string, observacao: l.observacao as string })),
    };
  });
}

/** Carga inicial das tabelas de referência, a partir da estrutura do repositório. Exige financeiro.lancar. */
export async function carregarPlanoDeContas(pool: pg.Pool, ctx: Contexto): Promise<{ contas: number; centros: number; origens: number; dePara: number }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'financeiro.lancar');
    for (const x of PLANO_CONTAS) {
      await c.query(
        `INSERT INTO servicos.plano_contas (organizacao_id, codigo, nome, bloco, agrupamento, observacao) VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (organizacao_id, codigo) DO UPDATE SET nome = EXCLUDED.nome, bloco = EXCLUDED.bloco, agrupamento = EXCLUDED.agrupamento`,
        [ctx.organizacaoId, x.codigo, x.nome, x.bloco, x.agrupamento, x.observacao],
      );
    }
    for (const x of CENTROS_CUSTO) {
      await c.query(
        `INSERT INTO servicos.centros_custo (organizacao_id, codigo, nome, descricao) VALUES ($1,$2,$3,$4)
           ON CONFLICT (organizacao_id, codigo) DO UPDATE SET nome = EXCLUDED.nome, descricao = EXCLUDED.descricao`,
        [ctx.organizacaoId, x.codigo, x.nome, x.descricao],
      );
    }
    for (const x of ORIGENS_RECURSO) {
      await c.query(
        `INSERT INTO servicos.origens_recurso (organizacao_id, codigo, nome, finalidade, regra) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (organizacao_id, codigo) DO UPDATE SET nome = EXCLUDED.nome, finalidade = EXCLUDED.finalidade, regra = EXCLUDED.regra`,
        [ctx.organizacaoId, x.codigo, x.nome, x.finalidade, x.regra],
      );
    }
    for (const x of DE_PARA) {
      await c.query(
        `INSERT INTO servicos.de_para_contas (organizacao_id, conta_origem, codigo_destino, centro_custo_padrao, observacao, definido_por)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (organizacao_id, conta_origem) DO NOTHING`,
        [ctx.organizacaoId, x.contaOrigem, x.codigoDestino, x.centroCustoPadrao, x.observacao, ctx.usuarioId],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'plano_de_contas_carregado', alvoTipo: 'plano_contas', dados: { contas: PLANO_CONTAS.length, dePara: DE_PARA.length } });
    return { contas: PLANO_CONTAS.length, centros: CENTROS_CUSTO.length, origens: ORIGENS_RECURSO.length, dePara: DE_PARA.length };
  });
}

/** Define o destino de uma conta que chegou sem mapeamento. Exige financeiro.lancar. */
export async function definirDestinoDaConta(pool: pg.Pool, ctx: Contexto, contaOrigem: string, codigoDestino: string, centroCusto: string): Promise<void> {
  const nome = contaOrigem.trim();
  if (!nome) throw new ErroValidacao('Informe a conta da contabilidade');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'financeiro.lancar');
    const anterior = await c.query(`SELECT codigo_destino FROM servicos.de_para_contas WHERE organizacao_id = $1 AND conta_origem = $2`, [ctx.organizacaoId, nome]);
    await c.query(
      `INSERT INTO servicos.de_para_contas (organizacao_id, conta_origem, codigo_destino, centro_custo_padrao, definido_por)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (organizacao_id, conta_origem) DO UPDATE SET codigo_destino = EXCLUDED.codigo_destino, centro_custo_padrao = EXCLUDED.centro_custo_padrao, definido_por = EXCLUDED.definido_por, definido_em = now()`,
      [ctx.organizacaoId, nome, codigoDestino, centroCusto, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'de_para_definido', alvoTipo: 'de_para', alvoId: nome, dados: { de: anterior.rows[0]?.codigo_destino ?? null, para: codigoDestino, centroCusto } });
  });
}
