import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { dataCivilValida } from './food_truck_janela';
import type { CategoriaFoodTruck } from './food_truck';

/** Regras de agendamento do Food Truck, editáveis pela administração do Food Truck (food_truck.gerenciar) na tela Parametrização. */
export type ParametrosFoodTruck = {
  /** Vagas por dia em cada categoria. */
  vagas: Record<CategoriaFoodTruck, number>;
  /** Regra fixa: uma visita semanal. */
  visitasSemana: number;
  /** Campo legado da base; não é utilizado para limitar agendamentos. */
  visitasMes: number;
  /** Horas cheias, em Brasília. */
  horaInicio: number;
  horaFim: number;
  /** Até esta hora do dia da visita é possível confirmar ou cancelar. */
  horaLimite: number;
  /** Meses de bloqueio na 1ª, na 2ª e da 3ª falta em diante. */
  mesesBloqueio: [number, number, number];
  /** A partir de qual falta as visitas já marcadas no período são canceladas. 0 = nunca. */
  cancelaApartir: number;
  /** Data (AAAA-MM-DD) a partir da qual a confirmação de presença vale: lembrete, falta automática e faltas pendentes. Null = sempre. */
  confirmacaoDesde: string | null;
  /** Data de início oficial das regras de recorrência e da janela de 30 dias. */
  regrasOficiaisDesde?: string | null;
};

/**
 * Vigentes enquanto a organização não salva os próprios parâmetros. São um ponto de partida, não a
 * regra da casa: o Golden Park usa hora limite 17h, gravada na Parametrização. Toda tela que mostra
 * esses números ao fornecedor lê a Parametrização da organização, nunca estes valores.
 */
export const PARAMETROS_PADRAO: ParametrosFoodTruck = {
  vagas: { salgado: 2, doce: 1, livre: 1 },
  visitasSemana: 1, visitasMes: 31, horaInicio: 18, horaFim: 22, horaLimite: 16, mesesBloqueio: [1, 3, 6], cancelaApartir: 2, confirmacaoDesde: null, regrasOficiaisDesde: null,
};

/** Opções das caixas de seleção. O servidor só aceita valores destas listas. */
const faixa = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
export const OPCOES_PARAMETROS = {
  vagas: faixa(0, 6),
  visitasSemana: [1],
  visitasMes: faixa(1, 31),
  horaInicio: faixa(12, 22),
  horaFim: faixa(13, 23),
  // A rotina de faltas roda de hora em hora, das 10h às 18h (vercel.json); às 10h sai o lembrete.
  horaLimite: faixa(11, 18),
  meses: faixa(1, 12),
  cancelaApartir: [1, 2, 3, 0],
} as const;

export async function lerParametros(c: pg.PoolClient, organizacaoId: string): Promise<ParametrosFoodTruck> {
  const l = (await c.query("SELECT *, to_char(confirmacao_desde, 'YYYY-MM-DD') AS confirmacao_desde_txt, to_char(regras_oficiais_desde, 'YYYY-MM-DD') AS regras_oficiais_desde_txt FROM servicos.parametros_food_truck WHERE organizacao_id = $1", [organizacaoId])).rows[0];
  if (!l) return PARAMETROS_PADRAO;
  return {
    vagas: { salgado: l.vagas_salgado, doce: l.vagas_doce, livre: l.vagas_livre },
    visitasSemana: 1, visitasMes: 31,
    horaInicio: l.hora_inicio, horaFim: l.hora_fim, horaLimite: l.hora_limite,
    mesesBloqueio: [l.meses_falta_1, l.meses_falta_2, l.meses_falta_3], cancelaApartir: l.cancela_a_partir,
    confirmacaoDesde: l.confirmacao_desde_txt ?? null, regrasOficiaisDesde: l.regras_oficiais_desde_txt ?? null,
  };
}

export async function parametrosFoodTruck(pool: pg.Pool, organizacaoId: string): Promise<ParametrosFoodTruck> {
  return comOrganizacao(pool, organizacaoId, (c) => lerParametros(c, organizacaoId));
}

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const capacidadeDiaria = (p: ParametrosFoodTruck) => p.vagas.salgado + p.vagas.doce + p.vagas.livre;
export const textoHorario = (p: ParametrosFoodTruck) => `${p.horaInicio}h às ${p.horaFim}h`;

export function textoRegraFaltas(p: ParametrosFoodTruck): string {
  const [m1, m2, m3] = p.mesesBloqueio;
  const mes = (n: number) => pl(n, 'mês', 'meses');
  const visitas = p.cancelaApartir === 0
    ? 'As visitas já marcadas são mantidas.'
    : p.cancelaApartir === 1
      ? 'As visitas marcadas dentro do período bloqueado são canceladas.'
      : `A partir da ${p.cancelaApartir}ª, as visitas marcadas dentro do período bloqueado também são canceladas; antes disso, são mantidas.`;
  return `Sem novos agendamentos por: 1ª falta, ${mes(m1)}; 2ª falta, ${mes(m2)}; 3ª falta em diante, ${mes(m3)}. ${visitas}`;
}

function validar(p: ParametrosFoodTruck): void {
  const em = (v: number, lista: readonly number[], nome: string) => { if (!lista.includes(v)) throw new ErroValidacao(`${nome}: escolha uma das opções da lista.`); };
  for (const [c, v] of Object.entries(p.vagas)) em(v, OPCOES_PARAMETROS.vagas, `Vagas (${c})`);
  if (capacidadeDiaria(p) < 1) throw new ErroValidacao('É preciso ter pelo menos 1 vaga por dia.');
  em(p.visitasSemana, OPCOES_PARAMETROS.visitasSemana, 'Visitas por semana');
  em(p.horaInicio, OPCOES_PARAMETROS.horaInicio, 'Início do atendimento');
  em(p.horaFim, OPCOES_PARAMETROS.horaFim, 'Fim do atendimento');
  em(p.horaLimite, OPCOES_PARAMETROS.horaLimite, 'Limite para confirmar ou cancelar');
  if (p.horaFim <= p.horaInicio) throw new ErroValidacao('O fim do atendimento deve ser depois do início.');
  if (p.horaLimite >= p.horaInicio) throw new ErroValidacao('O limite para confirmar ou cancelar deve ser antes do início do atendimento.');
  for (const m of p.mesesBloqueio) em(m, OPCOES_PARAMETROS.meses, 'Meses de bloqueio');
  if (p.mesesBloqueio[1] < p.mesesBloqueio[0] || p.mesesBloqueio[2] < p.mesesBloqueio[1]) throw new ErroValidacao('O bloqueio não pode diminuir de uma falta para a seguinte.');
  em(p.cancelaApartir, OPCOES_PARAMETROS.cancelaApartir, 'Cancelamento das visitas marcadas');
  if (p.regrasOficiaisDesde && !dataCivilValida(p.regrasOficiaisDesde)) throw new ErroValidacao('Data de início oficial inválida.');
  if (p.confirmacaoDesde !== null && !/^\d{4}-\d{2}-\d{2}$/.test(p.confirmacaoDesde)) throw new ErroValidacao('Data de início da confirmação inválida.');
}

/**
 * Salva as regras (food_truck.gerenciar). Não permite reduzir vagas abaixo do que já está marcado ou reservado
 * em alguma data futura. Devolve se o horário mudou, para atualizar os eventos já publicados.
 */
export async function salvarParametros(pool: pg.Pool, ctx: Contexto, p: ParametrosFoodTruck, hoje: string): Promise<{ horarioMudou: boolean }> {
  validar(p);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    // Administração do Food Truck (decisão de 19/12/2026): antes só o Gestor do sistema.
    await exigir(c, ctx, 'food_truck.gerenciar');
    const anterior = await lerParametros(c, ctx.organizacaoId);
    const cheias = (await c.query(
      `SELECT categoria, to_char(data, 'DD/MM/YYYY') AS data, count(*)::int AS total FROM (
         SELECT categoria, data FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND data >= $2::date AND estado IN ('agendada','confirmada')
         UNION ALL
         SELECT categoria, data FROM servicos.fila_espera_food_truck WHERE organizacao_id = $1 AND data >= $2::date AND estado = 'convocada' AND prazo_em > now()
       ) x GROUP BY categoria, x.data ORDER BY x.data`,
      [ctx.organizacaoId, hoje],
    )).rows as { categoria: CategoriaFoodTruck; data: string; total: number }[];
    const conflito = cheias.find((l) => p.vagas[l.categoria] < anterior.vagas[l.categoria] && l.total > p.vagas[l.categoria]);
    if (conflito) throw new ErroValidacao(`Não é possível reduzir as vagas de ${conflito.categoria} para ${p.vagas[conflito.categoria]}: em ${conflito.data} já há ${pl(conflito.total, 'visita marcada', 'visitas marcadas')}.`);
    await c.query(
      `INSERT INTO servicos.parametros_food_truck (organizacao_id, vagas_salgado, vagas_doce, vagas_livre, visitas_semana, visitas_mes,
         hora_inicio, hora_fim, hora_limite, meses_falta_1, meses_falta_2, meses_falta_3, cancela_a_partir, atualizado_por, confirmacao_desde, regras_oficiais_desde)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (organizacao_id) DO UPDATE SET vagas_salgado = EXCLUDED.vagas_salgado, vagas_doce = EXCLUDED.vagas_doce, vagas_livre = EXCLUDED.vagas_livre,
         visitas_semana = EXCLUDED.visitas_semana, visitas_mes = EXCLUDED.visitas_mes, hora_inicio = EXCLUDED.hora_inicio, hora_fim = EXCLUDED.hora_fim,
         hora_limite = EXCLUDED.hora_limite, meses_falta_1 = EXCLUDED.meses_falta_1, meses_falta_2 = EXCLUDED.meses_falta_2, meses_falta_3 = EXCLUDED.meses_falta_3,
         cancela_a_partir = EXCLUDED.cancela_a_partir, confirmacao_desde = EXCLUDED.confirmacao_desde, regras_oficiais_desde = EXCLUDED.regras_oficiais_desde, atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
      [ctx.organizacaoId, p.vagas.salgado, p.vagas.doce, p.vagas.livre, 1, 31, p.horaInicio, p.horaFim, p.horaLimite, ...p.mesesBloqueio, p.cancelaApartir, ctx.usuarioId, p.confirmacaoDesde, p.regrasOficiaisDesde === undefined ? anterior.regrasOficiaisDesde ?? null : p.regrasOficiaisDesde],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck.parametros_alterados', alvoTipo: 'food_truck', dados: { anterior, novo: p } });
    return { horarioMudou: anterior.horaInicio !== p.horaInicio || anterior.horaFim !== p.horaFim };
  });
}
