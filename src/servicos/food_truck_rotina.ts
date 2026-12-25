import type pg from 'pg';
import { processarPrazos, type Envio } from './food_truck_automacao';
import { gerarVisitasFixas } from './food_truck_vagas_fixas';
import { comOrganizacao } from '../nucleo/db';
import { hojeSaoPaulo } from '../painel/datas';

export type ResultadoRotina = {
  lembretes: number; faltas: number; visitasFixas: number; expiradas: number; promovidas: number;
  falhasEmail: number; falhasAgenda: number; falhasOrganizacao: number;
};

/**
 * Roda os prazos do Food Truck em todas as organizações ativas. Pode repetir no mesmo dia sem duplicar efeitos.
 * Falha de e-mail, de agenda ou de uma organização não interrompe as demais. Devolve só totais, sem dados pessoais.
 */
export async function rotinaFoodTruck(
  pool: pg.Pool, agora: Date, enviar: Envio, removerEvento: (eventoId: string) => Promise<void>,
): Promise<ResultadoRotina> {
  const t: ResultadoRotina = { lembretes: 0, faltas: 0, visitasFixas: 0, expiradas: 0, promovidas: 0, falhasEmail: 0, falhasAgenda: 0, falhasOrganizacao: 0 };
  const enviarSeguro: Envio = async (a) => {
    try { await enviar(a); } catch { t.falhasEmail++; }
  };
  const orgs = await pool.query("SELECT id FROM plataforma.organizacoes WHERE status = 'ativa'");
  for (const org of orgs.rows as { id: string }[]) {
    try {
      t.visitasFixas += await comOrganizacao(pool, org.id, (c) => gerarVisitasFixas(c, org.id, hojeSaoPaulo(agora)));
      const r = await processarPrazos(pool, org.id, agora, enviarSeguro);
      t.lembretes += r.lembretes;
      t.faltas += r.liberadas;
      t.expiradas += r.expiradas;
      t.promovidas += r.promovidas;
      for (const id of r.eventosParaRemover) {
        try { await removerEvento(id); } catch { t.falhasAgenda++; }
      }
    } catch {
      t.falhasOrganizacao++;
    }
  }
  return t;
}
