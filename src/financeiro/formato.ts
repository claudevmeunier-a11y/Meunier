/** Números para leitura, no padrão brasileiro. */

const UM_DECIMAL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/**
 * Percentual com vírgula decimal. toFixed sempre escreve ponto, que em português
 * se lê como separador de milhar: "102.8%" parece cento e dois mil.
 */
export function pct(valor: number | null | undefined, casas: 0 | 1 = 1): string {
  const n = valor ?? 0;
  return `${(casas === 0 ? INTEIRO : UM_DECIMAL).format(n)}%`;
}
