import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

/** Pré-requisitos da mudança, por unidade (formulário oficial). A administração dá o aceite de cada um. */
export const PRE_REQUISITOS = [
  { codigo: 'documento_posse', rotulo: 'Documento de posse' },
  { codigo: 'interfone', rotulo: 'Interfone solicitado' },
  { codigo: 'limpeza_lote', rotulo: 'Limpeza do lote de apoio' },
  { codigo: 'limpeza_rua', rotulo: 'Limpeza da rua' },
  { codigo: 'jardinagem', rotulo: 'Jardinagem' },
  { codigo: 'sentinel', rotulo: 'Cadastro no sistema de portaria (morador, dependentes e veículos com placa)' },
] as const;
export type CodigoPreRequisito = (typeof PRE_REQUISITOS)[number]['codigo'];

const ROTULO = Object.fromEntries(PRE_REQUISITOS.map((p) => [p.codigo, p.rotulo])) as Record<CodigoPreRequisito, string>;

/** Data no formato AAAA-MM-DD, não futura. */
function validarData(data: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) throw new ErroValidacao('Data inválida');
  if (data > new Date().toISOString().slice(0, 10)) throw new ErroValidacao('A data de realização não pode ser futura');
}

/** Administração aceita um pré-requisito da unidade, informando a data em que foi realizado. Exige servicos.decidir; o cadastro na portaria (sentinel) exige cadastro.gerenciar, que é da administração. */
export async function aceitarPreRequisito(
  pool: pg.Pool,
  ctx: Contexto,
  unidadeId: string,
  item: string,
  realizadoEm: string,
): Promise<void> {
  if (!(PRE_REQUISITOS as readonly { codigo: string }[]).some((p) => p.codigo === item)) throw new ErroValidacao('Pré-requisito inválido');
  validarData(realizadoEm);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    if (item === 'sentinel') await exigir(c, ctx, 'cadastro.gerenciar');
    const existe = await c.query('SELECT 1 FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, unidadeId]);
    if (!existe.rowCount) throw new ErroValidacao('Unidade não encontrada');
    await c.query(
      `INSERT INTO cadastro.pre_requisitos_unidade (organizacao_id, unidade_id, item, realizado_em, aceito_por)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organizacao_id, unidade_id, item)
       DO UPDATE SET realizado_em = EXCLUDED.realizado_em, aceito_por = EXCLUDED.aceito_por, aceito_em = now()`,
      [ctx.organizacaoId, unidadeId, item, realizadoEm, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'pre_requisito_aceito', alvoTipo: 'unidade', alvoId: unidadeId, dados: { item } });
  });
}

/** Pré-requisitos ainda sem aceite para a unidade identificada (ex.: G2-15). Sem unidade cadastrada, todos estão pendentes. */
export async function pendenciasPreRequisitos(
  c: pg.PoolClient,
  organizacaoId: string,
  identificadorUnidade: string,
): Promise<{ unidadeId: string | null; pendentes: { codigo: CodigoPreRequisito; rotulo: string }[] }> {
  const u = await c.query(
    'SELECT id FROM cadastro.unidades WHERE organizacao_id = $1 AND upper(identificador) = upper($2)',
    [organizacaoId, identificadorUnidade],
  );
  const unidadeId: string | null = u.rows[0]?.id ?? null;
  const aceitos = unidadeId
    ? (await c.query('SELECT item FROM cadastro.pre_requisitos_unidade WHERE organizacao_id = $1 AND unidade_id = $2', [organizacaoId, unidadeId])).rows.map((r) => r.item as string)
    : [];
  const pendentes = PRE_REQUISITOS.filter((p) => !aceitos.includes(p.codigo)).map((p) => ({ codigo: p.codigo, rotulo: ROTULO[p.codigo] }));
  return { unidadeId, pendentes };
}

/** Pendências de pré-requisitos da unidade de um pedido de mudança. Exige servicos.decidir. */
export async function pendenciasDoPedido(pool: pg.Pool, ctx: Contexto, identificadorUnidade: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    return pendenciasPreRequisitos(c, ctx.organizacaoId, identificadorUnidade);
  });
}
