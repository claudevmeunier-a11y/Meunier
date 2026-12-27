import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export type Veiculo = { id: string; unidadeId: string; unidade: string; placa: string; modelo: string; cor: string };

/** Placa no padrão antigo (ABC1234) ou Mercosul (ABC1D23). Aceita minúsculas e traço, normaliza. */
export function normalizarPlaca(valor: string): string {
  return valor.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function validar(d: { unidadeId: string; placa: string; modelo: string; cor: string }) {
  const placa = normalizarPlaca(d.placa);
  const modelo = d.modelo.trim();
  const cor = d.cor.trim();
  if (!/^[0-9a-f-]{36}$/i.test(d.unidadeId)) throw new ErroValidacao('Escolha a unidade do veículo');
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) throw new ErroValidacao('Placa inválida (ex.: ABC1D23 ou ABC1234)');
  if (modelo.length < 1 || modelo.length > 80) throw new ErroValidacao('Informe o modelo (até 80 caracteres)');
  if (cor.length < 1 || cor.length > 30) throw new ErroValidacao('Informe a cor (até 30 caracteres)');
  return { placa, modelo, cor };
}

/** Lista os veículos da organização. Exige veiculos.ver. */
export async function listarVeiculos(pool: pg.Pool, ctx: Contexto): Promise<Veiculo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'veiculos.ver');
    const r = await c.query(
      `SELECT v.id, v.unidade_id, u.identificador AS unidade, v.placa, v.modelo, v.cor
         FROM cadastro.veiculos v
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        ORDER BY u.identificador, v.placa`,
    );
    return r.rows.map((l) => ({ id: l.id, unidadeId: l.unidade_id, unidade: l.unidade, placa: l.placa, modelo: l.modelo, cor: l.cor }));
  });
}

/** Veículos de uma unidade do próprio morador. Exige portal.acessar e vínculo ativo com a unidade. */
export async function veiculosDaMinhaUnidade(pool: pg.Pool, ctx: Contexto, unidadeId: string): Promise<Veiculo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT v.id, v.unidade_id, u.identificador AS unidade, v.placa, v.modelo, v.cor
         FROM cadastro.veiculos v
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        WHERE v.organizacao_id = $1 AND v.unidade_id = $3
          AND EXISTS (SELECT 1 FROM cadastro.vinculos vi
                       WHERE vi.organizacao_id = v.organizacao_id AND vi.unidade_id = v.unidade_id AND vi.usuario_id = $2 AND vi.fim IS NULL)
        ORDER BY v.placa`,
      [ctx.organizacaoId, ctx.usuarioId, unidadeId],
    );
    return r.rows.map((l) => ({ id: l.id, unidadeId: l.unidade_id, unidade: l.unidade, placa: l.placa, modelo: l.modelo, cor: l.cor }));
  });
}

/** Cadastra um veículo. Exige veiculos.gerenciar. A placa é única na organização. */
export async function cadastrarVeiculo(
  pool: pg.Pool, ctx: Contexto, d: { unidadeId: string; placa: string; modelo: string; cor: string },
): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'veiculos.gerenciar');
    const v = validar(d);
    const unidade = await c.query('SELECT 1 FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, d.unidadeId]);
    if (!unidade.rows[0]) throw new ErroValidacao('Unidade não encontrada');
    const existe = await c.query('SELECT 1 FROM cadastro.veiculos WHERE organizacao_id = $1 AND placa = $2', [ctx.organizacaoId, v.placa]);
    if (existe.rows[0]) throw new ErroValidacao('Esta placa já está cadastrada.');
    const r = await c.query(
      `INSERT INTO cadastro.veiculos (organizacao_id, unidade_id, placa, modelo, cor, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [ctx.organizacaoId, d.unidadeId, v.placa, v.modelo, v.cor, ctx.usuarioId],
    );
    const id = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'veiculo_cadastrado', alvoTipo: 'veiculo', alvoId: id, dados: { placa: v.placa } });
    return id;
  });
}

/** Corrige um veículo (unidade, placa, modelo, cor). Exige veiculos.gerenciar. */
export async function corrigirVeiculo(
  pool: pg.Pool, ctx: Contexto, id: string, d: { unidadeId: string; placa: string; modelo: string; cor: string },
): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'veiculos.gerenciar');
    const v = validar(d);
    const unidade = await c.query('SELECT 1 FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, d.unidadeId]);
    if (!unidade.rows[0]) throw new ErroValidacao('Unidade não encontrada');
    const outro = await c.query('SELECT 1 FROM cadastro.veiculos WHERE organizacao_id = $1 AND placa = $2 AND id <> $3', [ctx.organizacaoId, v.placa, id]);
    if (outro.rows[0]) throw new ErroValidacao('Esta placa já está cadastrada em outro veículo.');
    const r = await c.query(
      `UPDATE cadastro.veiculos SET unidade_id = $3, placa = $4, modelo = $5, cor = $6, atualizado_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, d.unidadeId, v.placa, v.modelo, v.cor],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Veículo não encontrado');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'veiculo_corrigido', alvoTipo: 'veiculo', alvoId: id, dados: { placa: v.placa } });
  });
}
