import type { ParametrosFoodTruck } from './food_truck_parametros';

/** Regras de falta e bloqueio do Food Truck (pura, sem banco). Os valores vêm da Parametrização. */

/** Meses de bloqueio conforme quantas punições já houve. Depois da 3ª, repete a 3ª. */
export function mesesDeBloqueio(bloqueiosAnteriores: number, p: Pick<ParametrosFoodTruck, 'mesesBloqueio'>): number {
  return p.mesesBloqueio[Math.min(bloqueiosAnteriores, 2)]!;
}

/** Se esta falta cancela as visitas já marcadas no período bloqueado. */
export function cancelaVisitasMarcadas(bloqueiosAnteriores: number, p: Pick<ParametrosFoodTruck, 'cancelaApartir'>): boolean {
  return p.cancelaApartir > 0 && bloqueiosAnteriores + 1 >= p.cancelaApartir;
}

/** Soma meses a uma data YYYY-MM-DD (em UTC, sem horário). */
export function somarMeses(data: string, meses: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1 + meses, dia));
  return d.toISOString().slice(0, 10);
}
