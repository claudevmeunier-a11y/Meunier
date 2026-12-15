import type pg from 'pg';
import { hojeEmSaoPaulo } from './aniversarios';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { SEXOS_MORADOR } from './ficha';

export type DependenteSemDados = { id: string; nome: string; unidade: string };

/** Dependentes ativos que ainda não têm data de nascimento e sexo. Exige cadastro.gerenciar. */
export async function listarDependentesSemDados(pool: pg.Pool, ctx: Contexto): Promise<DependenteSemDados[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const r = await c.query(
      `SELECT f.id, f.dados->>'nome' AS nome, u.identificador AS unidade
         FROM cadastro.ficha_itens f
         JOIN cadastro.unidades u ON u.organizacao_id = f.organizacao_id AND u.id = f.unidade_id
        WHERE f.organizacao_id = $1 AND f.categoria = 'dependente' AND f.encerrado_em IS NULL
          AND NOT EXISTS (SELECT 1 FROM cadastro.dependente_dados d WHERE d.organizacao_id = f.organizacao_id AND d.ficha_item_id = f.id)
        ORDER BY u.identificador, f.dados->>'nome'`,
      [ctx.organizacaoId],
    );
    return r.rows.map((x) => ({ id: x.id, nome: x.nome ?? '', unidade: x.unidade }));
  });
}

/** Informa data de nascimento e sexo de um dependente que ainda não tem. Exige cadastro.gerenciar. */
export async function informarDadosDependente(pool: pg.Pool, ctx: Contexto, itemId: string, nascimento: string, sexo: string): Promise<void> {
  const hoje = hojeEmSaoPaulo();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || Number.isNaN(Date.parse(nascimento)) || nascimento < '1900-01-01' || nascimento > hoje) {
    throw new ErroValidacao('Data de nascimento inválida');
  }
  if (!(SEXOS_MORADOR as readonly string[]).includes(sexo)) throw new ErroValidacao('Informe o sexo do dependente');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const item = await c.query(
      `SELECT 1 FROM cadastro.ficha_itens WHERE organizacao_id = $1 AND id = $2 AND categoria = 'dependente' AND encerrado_em IS NULL`,
      [ctx.organizacaoId, itemId],
    );
    if (!item.rows[0]) throw new ErroValidacao('Dependente não encontrado');
    await c.query(
      `INSERT INTO cadastro.dependente_dados (organizacao_id, ficha_item_id, data_nascimento, sexo) VALUES ($1, $2, $3, $4)
       ON CONFLICT (organizacao_id, ficha_item_id) DO NOTHING`,
      [ctx.organizacaoId, itemId, nascimento, sexo],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'dependente_dados_informados', alvoTipo: 'ficha_item', alvoId: itemId, dados: {} });
  });
}
