import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { somarDias } from './food_truck_janela';
import { lerParametros } from './food_truck_parametros';
import { ocupacaoFoodTruck } from './food_truck_ocupacao';
import type { CategoriaFoodTruck } from './food_truck';

export const DIAS_VIGIADOS = 14;

export type TipoAlerta = 'excesso' | 'removida_google' | 'data_diferente' | 'fora_google' | 'evento_sem_fornecedor' | 'sem_confirmacao' | 'dia_vago';
export type AlertaAgenda = { tipo: TipoAlerta; data: string; texto: string };

const CATEGORIAS: [CategoriaFoodTruck, string][] = [['salgado', 'Salgado'], ['doce', 'Doce'], ['livre', 'Diversos']];
const ORDEM: TipoAlerta[] = ['excesso', 'removida_google', 'data_diferente', 'fora_google', 'evento_sem_fornecedor', 'sem_confirmacao', 'dia_vago'];

/**
 * Vigia da agenda do Food Truck: confere os próximos dias e aponta o que pede atenção.
 * Somente leitura, sobre o banco (a cópia do Google é atualizada pela rotina diária). Exige food_truck.gerenciar.
 */
export async function vigiarAgendaFoodTruck(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<AlertaAgenda[]> {
  const fim = somarDias(hoje, DIAS_VIGIADOS - 1);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const { vagas } = await lerParametros(c, ctx.organizacaoId);
    const ocupacao = await ocupacaoFoodTruck(c, ctx.organizacaoId, hoje, fim);
    const reservas = (await c.query(
      `SELECT to_char(a.data,'YYYY-MM-DD') AS data, a.nome, a.estado, a.evento_id, a.vaga_fixa_id,
              g.ativo AS google_ativo, to_char(g.data,'YYYY-MM-DD') AS google_data
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.agenda_google_arquivo g ON g.organizacao_id = a.organizacao_id AND g.evento_id = a.evento_id
        WHERE a.data BETWEEN $1::date AND $2::date AND a.estado IN ('agendada','confirmada')
        ORDER BY a.data, a.nome`, [hoje, fim])).rows;
    const eventos = (await c.query(
      `SELECT to_char(g.data,'YYYY-MM-DD') AS data, g.titulo, g.fornecedor_id, g.categoria,
              EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a WHERE a.organizacao_id = g.organizacao_id AND a.evento_id = g.evento_id) AS com_reserva
         FROM servicos.agenda_google_arquivo g
        WHERE g.data BETWEEN $1::date AND $2::date AND g.agenda = 'food_truck' AND g.ativo
        ORDER BY g.data, g.titulo`, [hoje, fim])).rows;

    const alertas: AlertaAgenda[] = [];
    const com = (tipo: TipoAlerta, data: string, texto: string) => alertas.push({ tipo, data, texto });

    for (const [data, total] of Object.entries(ocupacao)) {
      for (const [categoria, rotulo] of CATEGORIAS) {
        if (total[categoria] > vagas[categoria]) com('excesso', data, `${rotulo}: ${total[categoria]} agendados para ${vagas[categoria]} vaga(s).`);
      }
    }
    for (const r of reservas) {
      if (r.google_ativo === false) com('removida_google', r.data, `${r.nome}: visita ativa no sistema, mas o evento saiu do Google Agenda.`);
      else if (r.google_data && r.google_data !== r.data) com('data_diferente', r.data, `${r.nome}: no Google Agenda o evento está em outra data.`);
      // Visitas de vaga fixa podem não ter evento próprio no Google.
      else if (!r.evento_id && !r.vaga_fixa_id) com('fora_google', r.data, `${r.nome}: visita sem evento no Google Agenda.`);
      if (r.data === hoje && r.estado === 'agendada') com('sem_confirmacao', r.data, `${r.nome}: visita de hoje ainda sem confirmação.`);
    }
    for (const e of eventos) {
      if (!e.com_reserva && (!e.fornecedor_id || !e.categoria)) com('evento_sem_fornecedor', e.data, `"${e.titulo}": evento do Google sem fornecedor ou categoria definidos.`);
    }
    const comVisita = new Set([...reservas, ...eventos].map((x) => x.data as string));
    for (let data = hoje; data <= fim; data = somarDias(data, 1)) {
      if (!comVisita.has(data)) com('dia_vago', data, 'Nenhum Food Truck marcado.');
    }
    return alertas.sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || a.data.localeCompare(b.data));
  });
}
