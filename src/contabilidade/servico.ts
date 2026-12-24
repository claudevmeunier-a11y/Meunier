import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { PLANO_CONTABIL, type ContaContabil } from './plano-contabil';
import {
  COMPETENCIA,
  ErroContabil,
  montarBalanco,
  montarBalancete,
  montarResultado,
  totalDoLancamento,
  validarLancamento,
  type Balanco,
  type Lancamento,
  type LinhaBalancete,
  type Resultado,
} from './modelo';
import { converterDemonstrativo } from './conversao';
import { carregarReferencia } from '../financeiro/servico';

/** A contabilidade é restrita: só quem tem contabilidade.ver enxerga qualquer coisa daqui. */

export async function carregarPlanoContabil(pool: pg.Pool, ctx: Contexto): Promise<ContaContabil[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.ver');
    const r = await c.query(
      `SELECT codigo, nome, nivel, natureza, grupo, aceita_lancamento, observacao
         FROM servicos.contabil_contas WHERE organizacao_id = $1 AND ativo ORDER BY codigo`,
      [ctx.organizacaoId],
    );
    if (r.rowCount === 0) return PLANO_CONTABIL;
    return r.rows.map((l) => ({
      codigo: l.codigo as string,
      nome: l.nome as string,
      nivel: Number(l.nivel) as ContaContabil['nivel'],
      natureza: l.natureza as ContaContabil['natureza'],
      grupo: l.grupo as ContaContabil['grupo'],
      aceitaLancamento: l.aceita_lancamento as boolean,
      observacao: l.observacao as string,
    }));
  });
}

/** Carga inicial do plano. Exige contabilidade.lancar. */
export async function instalarPlanoContabil(pool: pg.Pool, ctx: Contexto): Promise<number> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.lancar');
    for (const x of PLANO_CONTABIL) {
      await c.query(
        `INSERT INTO servicos.contabil_contas (organizacao_id, codigo, nome, nivel, natureza, grupo, aceita_lancamento, observacao)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (organizacao_id, codigo) DO UPDATE SET nome = EXCLUDED.nome, nivel = EXCLUDED.nivel,
             natureza = EXCLUDED.natureza, grupo = EXCLUDED.grupo, aceita_lancamento = EXCLUDED.aceita_lancamento`,
        [ctx.organizacaoId, x.codigo, x.nome, x.nivel, x.natureza, x.grupo, x.aceitaLancamento, x.observacao],
      );
    }
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'plano_contabil_instalado',
      alvoTipo: 'contabil_contas',
      dados: { contas: PLANO_CONTABIL.length },
    });
    return PLANO_CONTABIL.length;
  });
}

const competenciaParaData = (competencia: string) => `${competencia}-01`;

async function competenciaEncerrada(c: pg.PoolClient, ctx: Contexto, competencia: string): Promise<boolean> {
  const r = await c.query(
    `SELECT situacao FROM servicos.contabil_competencias WHERE organizacao_id = $1 AND competencia = $2`,
    [ctx.organizacaoId, competenciaParaData(competencia)],
  );
  return r.rows[0]?.situacao === 'encerrada';
}

/** Grava um lançamento. Débito e crédito são conferidos antes de qualquer escrita. */
export async function registrarLancamento(pool: pg.Pool, ctx: Contexto, l: Lancamento): Promise<string> {
  const plano = await carregarPlanoContabil(pool, ctx);
  validarLancamento(l, plano);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.lancar');
    if (await competenciaEncerrada(c, ctx, l.competencia)) {
      throw new ErroValidacao(`A competência ${l.competencia} está encerrada`);
    }
    const r = await c.query(
      `INSERT INTO servicos.contabil_lancamentos (organizacao_id, competencia, data, historico, origem, referencia, criado_por)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [ctx.organizacaoId, competenciaParaData(l.competencia), l.data, l.historico.trim(), l.origem, l.referencia ?? '', ctx.usuarioId],
    );
    const id = r.rows[0]!.id as string;
    for (const p of l.partidas) {
      await c.query(
        `INSERT INTO servicos.contabil_partidas (organizacao_id, lancamento_id, conta, tipo, valor_centavos, centro_custo, fonte_recurso)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [ctx.organizacaoId, id, p.conta, p.tipo, p.valorCentavos, p.centroCusto ?? 'CC99', p.fonteRecurso ?? 'OR1'],
      );
    }
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'lancamento_registrado',
      alvoTipo: 'contabil_lancamento',
      alvoId: id,
      dados: { competencia: l.competencia, total: totalDoLancamento(l), partidas: l.partidas.length },
    });
    return id;
  });
}

export type MovimentoConta = { conta: string; debitos: number; creditos: number };

/** Movimento acumulado até a competência, ou só dela quando apenasNoMes. */
export async function movimento(
  pool: pg.Pool,
  ctx: Contexto,
  ate: string,
  apenasNoMes = false,
): Promise<MovimentoConta[]> {
  if (!COMPETENCIA.test(ate)) throw new ErroValidacao('Competência inválida');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.ver');
    const r = await c.query(
      `SELECT p.conta,
              COALESCE(SUM(p.valor_centavos) FILTER (WHERE p.tipo = 'debito'), 0) AS debitos,
              COALESCE(SUM(p.valor_centavos) FILTER (WHERE p.tipo = 'credito'), 0) AS creditos
         FROM servicos.contabil_partidas p
         JOIN servicos.contabil_lancamentos l ON l.organizacao_id = p.organizacao_id AND l.id = p.lancamento_id
        WHERE p.organizacao_id = $1 AND l.estornado_por IS NULL
          AND ($3::boolean IS FALSE OR l.competencia = $2::date)
          AND l.competencia <= $2::date
        GROUP BY p.conta ORDER BY p.conta`,
      [ctx.organizacaoId, competenciaParaData(ate), apenasNoMes],
    );
    return r.rows.map((l) => ({ conta: l.conta as string, debitos: Number(l.debitos), creditos: Number(l.creditos) }));
  });
}

export type Demonstracoes = {
  competencia: string;
  balancete: LinhaBalancete[];
  resultado: Resultado;
  balanco: Balanco;
};

/** Balancete, resultado do mês e balanço acumulado. */
export async function demonstracoes(pool: pg.Pool, ctx: Contexto, competencia: string): Promise<Demonstracoes> {
  const plano = await carregarPlanoContabil(pool, ctx);
  const [acumulado, doMes] = await Promise.all([
    movimento(pool, ctx, competencia),
    movimento(pool, ctx, competencia, true),
  ]);
  const balancete = montarBalancete(plano, acumulado);
  const resultado = montarResultado(montarBalancete(plano, doMes));
  const resultadoAcumulado = montarResultado(balancete);
  return { competencia, balancete, resultado, balanco: montarBalanco(balancete, resultadoAcumulado.superavit) };
}

export type ImportacaoContabil = { competencia: string; lancamentos: number; semDestino: string[]; jaImportada: boolean };

/** Converte um demonstrativo já publicado em lançamentos. Não repete competência já importada. */
export async function importarDemonstrativo(
  pool: pg.Pool,
  ctx: Contexto,
  competencia: string,
): Promise<ImportacaoContabil> {
  if (!COMPETENCIA.test(competencia)) throw new ErroValidacao('Competência inválida');
  const { dePara } = await carregarReferencia(pool, ctx);

  const dados = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.lancar');
    const r = await c.query(
      `SELECT dados FROM servicos.demonstrativos_financeiros WHERE organizacao_id = $1 AND competencia = $2`,
      [ctx.organizacaoId, competenciaParaData(competencia)],
    );
    if (r.rowCount === 0) throw new ErroValidacao(`Não há demonstrativo de ${competencia}`);
    return r.rows[0]!.dados as Parameters<typeof converterDemonstrativo>[1];
  });

  const { lancamentos, semDestino } = converterDemonstrativo(competencia, dados, dePara);
  const plano = await carregarPlanoContabil(pool, ctx);
  for (const l of lancamentos) validarLancamento(l, plano);

  let gravados = 0;
  for (const l of lancamentos) {
    try {
      await registrarLancamento(pool, ctx, l);
      gravados += 1;
    } catch (e) {
      const codigo = (e as { code?: string }).code;
      if (codigo !== '23505') throw e; // já importada
    }
  }
  return { competencia, lancamentos: gravados, semDestino, jaImportada: gravados === 0 && lancamentos.length > 0 };
}

/** Encerra a competência. Exige contabilidade.fechar, que não convive com contabilidade.lancar. */
export async function encerrarCompetencia(pool: pg.Pool, ctx: Contexto, competencia: string): Promise<void> {
  if (!COMPETENCIA.test(competencia)) throw new ErroValidacao('Competência inválida');
  const { balanco } = await demonstracoes(pool, ctx, competencia);
  if (!balanco.fecha) throw new ErroContabil('O balanço não fecha: ativo e passivo divergem');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.fechar');
    await c.query(
      `INSERT INTO servicos.contabil_competencias (organizacao_id, competencia, situacao, encerrada_por, encerrada_em)
         VALUES ($1,$2,'encerrada',$3, now())
         ON CONFLICT (organizacao_id, competencia) DO UPDATE SET situacao = 'encerrada', encerrada_por = EXCLUDED.encerrada_por, encerrada_em = now()`,
      [ctx.organizacaoId, competenciaParaData(competencia), ctx.usuarioId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'competencia_encerrada',
      alvoTipo: 'contabil_competencia',
      alvoId: competencia,
      dados: { totalAtivo: balanco.totalAtivo },
    });
  });
}
