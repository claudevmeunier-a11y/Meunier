import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';

export const MODALIDADES_FOOD_TRUCK = { avulso: 'Avulso', semanal: 'Fixo semanal', quinzenal: 'Fixo quinzenal' } as const;
export type ModalidadeAgendamento = keyof typeof MODALIDADES_FOOD_TRUCK;

export async function lerModalidadeFornecedor(pool: pg.Pool, ctx: Contexto, usuarioId: string): Promise<ModalidadeAgendamento> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query('SELECT modalidade_agendamento FROM servicos.fichas_food_truck WHERE organizacao_id=$1 AND usuario_id=$2', [ctx.organizacaoId, usuarioId]);
    if (!r.rowCount) throw new ErroValidacao('Fornecedor não encontrado');
    return r.rows[0].modalidade_agendamento as ModalidadeAgendamento;
  });
}

export async function definirModalidadeFornecedor(pool: pg.Pool, ctx: Contexto, usuarioId: string, modalidade: string): Promise<void> {
  if (!Object.hasOwn(MODALIDADES_FOOD_TRUCK, modalidade)) throw new ErroValidacao('Modalidade inválida');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query('SELECT modalidade_agendamento FROM servicos.fichas_food_truck WHERE organizacao_id=$1 AND usuario_id=$2 FOR UPDATE', [ctx.organizacaoId, usuarioId]);
    if (!r.rowCount) throw new ErroValidacao('Fornecedor não encontrado');
    const anterior = r.rows[0].modalidade_agendamento;
    if (anterior === modalidade) return;
    const freq = modalidade === 'semanal' ? 1 : modalidade === 'quinzenal' ? 2 : 0;
    const encerradas = await c.query('UPDATE servicos.vagas_fixas_food_truck SET ativo=false WHERE organizacao_id=$1 AND usuario_id=$2 AND ativo AND frequencia_semanas<>$3', [ctx.organizacaoId, usuarioId, freq]);
    await c.query('UPDATE servicos.fichas_food_truck SET modalidade_agendamento=$3 WHERE organizacao_id=$1 AND usuario_id=$2', [ctx.organizacaoId, usuarioId, modalidade]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_modalidade_alterada', alvoTipo: 'food_truck', alvoId: usuarioId, dados: { anterior, modalidade, regrasEncerradas: encerradas.rowCount ?? 0 } });
  });
}
