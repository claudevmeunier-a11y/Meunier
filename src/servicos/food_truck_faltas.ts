/** Regras de falta e bloqueio do Food Truck (pura, sem banco). */

export const FALTAS_PARA_BLOQUEIO = 2;
/** Duração do bloqueio, em meses, por ordem do bloqueio. Depois do último, repete o último. */
export const MESES_DE_BLOQUEIO = [1, 3, 6] as const;

export function mesesDeBloqueio(bloqueiosAnteriores: number): number {
  return MESES_DE_BLOQUEIO[Math.min(bloqueiosAnteriores, MESES_DE_BLOQUEIO.length - 1)];
}

/** Soma meses a uma data YYYY-MM-DD (em UTC, sem horário). */
export function somarMeses(data: string, meses: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1 + meses, dia));
  return d.toISOString().slice(0, 10);
}
