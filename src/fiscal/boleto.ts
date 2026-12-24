/**
 * Leitura da linha digitável do boleto.
 *
 * O boleto em PDF quase nunca traz o valor e o vencimento em texto legível,
 * mas a linha digitável os carrega codificados. Lê-la é mais confiável do que
 * procurar rótulos no papel.
 */

/** O fator de vencimento voltou a 1000 em 22/02/2025, quando a contagem antiga esgotou. */
const BASE_NOVA = Date.UTC(2025, 1, 22);
const BASE_ANTIGA = Date.UTC(1997, 9, 7);
const DIA = 86_400_000;

/** Acha os 47 dígitos da linha digitável, mesmo impressa em grupos com pontos e espaços. */
export function acharLinhaDigitavel(texto: string): string {
  for (const linha of texto.split('\n')) {
    const so = linha.replace(/[^\d]/g, '');
    if (so.length === 47) return so;
    // A linha pode trazer o código do banco antes, como "341-7 34191.09107 ...".
    if (so.length > 47) {
      for (let i = 0; i + 47 <= so.length; i += 1) {
        const pedaco = so.slice(i, i + 47);
        if (conferirCampos(pedaco)) return pedaco;
      }
    }
  }
  return '';
}

/** Dígito verificador dos campos 1 a 3, pelo módulo 10. */
export function digitoModulo10(base: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i -= 1) {
    const p = Number(base[i]) * peso;
    soma += p > 9 ? p - 9 : p;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - (soma % 10)) % 10;
}

/** Confere os três primeiros campos, para não confundir outra sequência com a linha. */
export function conferirCampos(linha: string): boolean {
  if (linha.length !== 47) return false;
  const campos: [string, string][] = [
    [linha.slice(0, 9), linha[9]],
    [linha.slice(10, 20), linha[20]],
    [linha.slice(21, 31), linha[31]],
  ];
  return campos.every(([base, dv]) => digitoModulo10(base) === Number(dv));
}

/** Valor do boleto: os dez últimos dígitos, em centavos. Zero significa "sem valor fixo". */
export function valorDaLinha(linha: string): number | null {
  if (linha.length !== 47) return null;
  const centavos = Number(linha.slice(37, 47));
  if (!Number.isFinite(centavos) || centavos === 0) return null;
  return centavos / 100;
}

/**
 * Vencimento pelo fator. Um mesmo fator serve às duas contagens, então escolhe a
 * que cair mais perto da data de referência (a emissão ou a chegada do e-mail).
 */
export function vencimentoDaLinha(linha: string, referencia: string): string | null {
  if (linha.length !== 47) return null;
  const fator = Number(linha.slice(33, 37));
  if (!Number.isFinite(fator) || fator === 0) return null;
  const ref = Date.parse(`${referencia}T00:00:00Z`);
  const candidatos = [BASE_NOVA + (fator - 1000) * DIA, BASE_ANTIGA + fator * DIA];
  const escolhido = Number.isFinite(ref)
    ? candidatos.reduce((a, b) => (Math.abs(a - ref) <= Math.abs(b - ref) ? a : b))
    : candidatos[0];
  // Um vencimento a mais de dois anos da referência não é deste boleto.
  if (Number.isFinite(ref) && Math.abs(escolhido - ref) > 730 * DIA) return null;
  return new Date(escolhido).toISOString().slice(0, 10);
}
