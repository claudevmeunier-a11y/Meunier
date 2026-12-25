import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

/**
 * Anulação da punição de falta, pela Administração.
 *
 * A regra da falta é dura de propósito: quem confirma e não aparece deixa a vaga morrer, e o
 * prejudicado é o outro Food Truck que queria aquele dia. Por isso o sistema não aceita justificativa
 * — aceitar abriria a negociação que o prazo de cancelamento fechou, e exigiria da Administração
 * julgar se a foto do pneu é daquele carro e daquele dia.
 *
 * A emergência real existe, e é rara. Para ela, a saída não é uma regra nova: é a Administração
 * poder anular a punição caso a caso, com o motivo registrado em auditoria. A regra continua
 * valendo igual para todos, e a exceção fica visível e rastreável.
 *
 * A visita continua no histórico como falta, porque foi o que aconteceu. O que se anula é a pena:
 * o bloqueio sai e a falta deixa de contar para a severidade da próxima. Visitas que a punição
 * tenha cancelado não voltam sozinhas — a vaga pode já ter sido ocupada por outro fornecedor.
 */
export async function anularPunicaoFoodTruck(
  pool: pg.Pool,
  ctx: Contexto,
  p: { usuarioId: string; motivo: string },
): Promise<{ nome: string; bloqueiosRestantes: number }> {
  const motivo = p.motivo.trim();
  if (motivo.length < 10) throw new ErroValidacao('Descreva o motivo da anulação (ao menos 10 caracteres). Ele fica registrado na auditoria.');
  if (motivo.length > 500) throw new ErroValidacao('O motivo deve ter até 500 caracteres.');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const f = (await c.query(
      `SELECT nome, bloqueios_aplicados, to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate
         FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2 FOR UPDATE`,
      [ctx.organizacaoId, p.usuarioId],
    )).rows[0];
    if (!f) throw new ErroValidacao('Fornecedor não encontrado.');
    const bloqueios = Number(f.bloqueios_aplicados);
    if (bloqueios === 0 && !f.ate) throw new ErroValidacao('Este fornecedor não tem punição a anular.');
    const r = (await c.query(
      `UPDATE servicos.fichas_food_truck
          SET bloqueios_aplicados = GREATEST(bloqueios_aplicados - 1, 0), bloqueado_ate = NULL, faltas_pendentes = 0
        WHERE organizacao_id = $1 AND usuario_id = $2
        RETURNING bloqueios_aplicados`,
      [ctx.organizacaoId, p.usuarioId],
    )).rows[0];
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck.punicao_anulada',
      alvoTipo: 'food_truck', alvoId: p.usuarioId,
      dados: { motivo, bloqueioAnterior: f.ate ?? null, bloqueiosAntes: bloqueios, bloqueiosDepois: Number(r.bloqueios_aplicados) },
    });
    return { nome: f.nome as string, bloqueiosRestantes: Number(r.bloqueios_aplicados) };
  });
}
