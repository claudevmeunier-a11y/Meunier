/** Regras de falta e bloqueio do Food Truck (pura, sem banco). */

/**
 * Cada falta gera punição, que aumenta a cada vez. Durante o bloqueio não há novos agendamentos.
 * 1ª falta: 1 mês, mantendo as visitas já marcadas. 2ª: 3 meses. 3ª em diante: 6 meses.
 * Da 2ª em diante, as visitas já marcadas dentro do período bloqueado são canceladas.
 */
export const TEXTO_REGRA_FALTAS =
  '1ª falta: 1 mês sem novos agendamentos, mantendo as visitas já marcadas. 2ª falta: 3 meses. 3ª falta em diante: 6 meses. A partir da 2ª, as visitas marcadas dentro do período bloqueado também são canceladas.';

/** Duração do bloqueio, em meses, por ordem da falta. Depois do último, repete o último. */
export const MESES_DE_BLOQUEIO = [1, 3, 6] as const;

export function mesesDeBloqueio(bloqueiosAnteriores: number): number {
  return MESES_DE_BLOQUEIO[Math.min(bloqueiosAnteriores, MESES_DE_BLOQUEIO.length - 1)];
}

/** A 1ª punição mantém as visitas já marcadas; da 2ª em diante, as do período bloqueado são canceladas. */
export function cancelaVisitasMarcadas(bloqueiosAnteriores: number): boolean {
  return bloqueiosAnteriores >= 1;
}

/** Soma meses a uma data YYYY-MM-DD (em UTC, sem horário). */
export function somarMeses(data: string, meses: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1 + meses, dia));
  return d.toISOString().slice(0, 10);
}
