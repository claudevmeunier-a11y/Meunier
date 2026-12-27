import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { lerDrivvo } from './drivvo';
import type { Lancamento } from './painel';

export type VeiculoFrota = { id: string; nome: string; modelo: string; placa: string; medidor: 'km' | 'h' };

export async function listarFrota(pool: pg.Pool, ctx: Contexto): Promise<VeiculoFrota[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.ver');
    return (await c.query<VeiculoFrota>('SELECT id, nome, modelo, placa, medidor FROM frota.veiculos ORDER BY nome')).rows;
  });
}

export async function lancamentosDoVeiculo(pool: pg.Pool, ctx: Contexto, veiculoId: string): Promise<Lancamento[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.ver');
    const r = await c.query(
      `SELECT tipo, data::text, medicao, valor, parcelas, primeira_parcela::text AS primeira
         FROM frota.lancamentos WHERE veiculo_id = $1`,
      [veiculoId],
    );
    return r.rows.map((l) => ({
      tipo: l.tipo, data: l.data, medicao: Number(l.medicao), valor: Number(l.valor), parcelas: l.parcelas, primeiraParcela: l.primeira,
    }));
  });
}

/**
 * Importa o CSV do Drivvo (histórico completo do veículo). Reimportar substitui o que veio do
 * Drivvo, sem duplicar, e preserva o que for lançado no próprio sistema.
 */
export async function importarDrivvo(pool: pg.Pool, ctx: Contexto, texto: string, medidor: string): Promise<{ id: string; nome: string; total: number }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.gerenciar');
    const a = lerDrivvo(texto);
    const id = (await c.query(
      `INSERT INTO frota.veiculos (organizacao_id, nome, modelo, placa, medidor) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organizacao_id, nome) DO UPDATE SET modelo = EXCLUDED.modelo, placa = EXCLUDED.placa, medidor = EXCLUDED.medidor
       RETURNING id`,
      [ctx.organizacaoId, a.nome, a.modelo, a.placa, medidor === 'h' ? 'h' : 'km'],
    )).rows[0].id as string;
    await c.query(`DELETE FROM frota.lancamentos WHERE veiculo_id = $1 AND origem = 'drivvo'`, [id]);
    for (const l of a.lancamentos) {
      await c.query(
        `INSERT INTO frota.lancamentos (organizacao_id, veiculo_id, tipo, data, medicao, valor, parcelas, primeira_parcela, descricao, origem)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'drivvo')`,
        [ctx.organizacaoId, id, l.tipo, l.data, l.medicao, l.valor, l.parcelas, l.primeiraParcela, l.descricao],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'frota_importada', alvoTipo: 'veiculo_frota', alvoId: id, dados: { registros: a.lancamentos.length } });
    return { id, nome: a.nome, total: a.lancamentos.length };
  });
}
