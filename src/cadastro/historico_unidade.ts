import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { TIPOS_UNIDADE } from './servico';

/** Campos editáveis da unidade. O identificador é permanente e não entra aqui. */
const CAMPOS = {
  tipo: { max: 20 },
  agrupamento: { max: 60 },
  numero: { max: 20 },
  logradouro: { max: 200 },
  complemento: { max: 100 },
  empreendimento: { max: 100 },
  situacao: { max: 60 },
} as const;
export type CampoUnidade = keyof typeof CAMPOS;

export type DadosUnidade = Record<CampoUnidade, string | null> & { identificador: string };

const limpo = (v: unknown): string | null => {
  const t = typeof v === 'string' ? v.trim() : '';
  return t === '' ? null : t;
};

export async function obterUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<DadosUnidade | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT identificador, tipo, agrupamento, numero, logradouro, complemento, empreendimento, situacao
         FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, unidadeId],
    );
    return (r.rows[0] as DadosUnidade) ?? null;
  });
}

/**
 * Atualiza os dados da unidade. Grava no histórico apenas os campos que mudaram,
 * com valor anterior e novo, na mesma transação da alteração. Exige cadastro.gerenciar.
 */
export async function atualizarUnidade(
  pool: pg.Pool,
  ctx: Contexto,
  unidadeId: string,
  bruto: Partial<Record<CampoUnidade, unknown>>,
): Promise<string[]> {
  const novos: Record<CampoUnidade, string | null> = {} as Record<CampoUnidade, string | null>;
  for (const campo of Object.keys(CAMPOS) as CampoUnidade[]) {
    const v = limpo(bruto[campo]);
    if (v && v.length > CAMPOS[campo].max) throw new ErroValidacao(`${campo}: máximo de ${CAMPOS[campo].max} caracteres`);
    novos[campo] = v;
  }
  if (!novos.tipo || !(TIPOS_UNIDADE as readonly string[]).includes(novos.tipo)) throw new ErroValidacao('Tipo de unidade inválido');

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const atual = (await c.query(
      `SELECT ${Object.keys(CAMPOS).join(', ')} FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
      [ctx.organizacaoId, unidadeId],
    )).rows[0];
    if (!atual) throw new ErroValidacao('Unidade não encontrada nesta organização');

    const mudancas = (Object.keys(CAMPOS) as CampoUnidade[]).filter((k) => (atual[k] ?? null) !== novos[k]);
    if (mudancas.length === 0) return [];

    await c.query(
      `UPDATE cadastro.unidades
          SET tipo = $3, agrupamento = $4, numero = $5, logradouro = $6, complemento = $7, empreendimento = $8, situacao = $9
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, unidadeId, novos.tipo, novos.agrupamento, novos.numero, novos.logradouro, novos.complemento, novos.empreendimento, novos.situacao],
    );
    for (const campo of mudancas) {
      await c.query(
        `INSERT INTO cadastro.unidade_historico (organizacao_id, unidade_id, campo, valor_anterior, valor_novo, alterado_por)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [ctx.organizacaoId, unidadeId, campo, atual[campo] ?? null, novos[campo], ctx.usuarioId],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'unidade_atualizada', alvoTipo: 'unidade', alvoId: unidadeId, dados: { campos: mudancas } });
    return mudancas;
  });
}

/** Histórico completo da unidade: alterações de dados e eventos de auditoria. Exige cadastro.gerenciar. */
export async function historicoDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const alteracoes = (await c.query(
      `SELECT h.campo, h.valor_anterior, h.valor_novo, h.alterado_em, u.email AS por
         FROM cadastro.unidade_historico h JOIN identidade.usuarios u ON u.id = h.alterado_por
        WHERE h.organizacao_id = $1 AND h.unidade_id = $2
        ORDER BY h.alterado_em DESC`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    const vinculos = (await c.query(
      `SELECT v.tipo, v.inicio, v.fim, u.nome, u.email
         FROM cadastro.vinculos v JOIN identidade.usuarios u ON u.id = v.usuario_id
        WHERE v.organizacao_id = $1 AND v.unidade_id = $2
        ORDER BY v.inicio DESC`,
      [ctx.organizacaoId, unidadeId],
    )).rows;
    return { alteracoes, vinculos };
  });
}
