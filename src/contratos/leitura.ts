import { linhasDoPdf } from '../financeiro/extracao';

// Leitura do vencimento no texto do contrato. É deliberadamente conservadora: só devolve uma data
// quando o texto aponta para um único fim de vigência. Na dúvida, devolve null e a pessoa informa.
// PDF apenas digitalizado (imagem, sem texto) não é lido.

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DATA = String.raw`(\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{1,2}º? de (?:${MESES.join('|')}) de \d{4})`;

/** Expressões que anunciam o fim da vigência, seguidas de perto pela data. */
const FIM = new RegExp(
  String.raw`(?:vigencia|vigorara|vigorar|prazo de validade|prazo do contrato|prazo contratual|termino|terminando|encerrando(?:-se)?|encerrara|encerra-se|valido)\b[^.;]{0,120}?\b(?:ate(?: o)?(?: dia)?|em|no dia)\s*:?\s*${DATA}`,
  'g',
);
/** "prazo de 12 (doze) meses". */
const DURACAO = /(?:vigencia|prazo)\b[^.;]{0,60}?\b(\d{1,3})\s*(?:\([^)]*\)\s*)?(meses|mes|anos|ano)\b/g;

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
}

function iso(ano: number, mes: number, dia: number): string | null {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (ano < 2000 || ano > 2100 || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
  return d.toISOString().slice(0, 10);
}

function paraIso(data: string): string | null {
  const numerica = data.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (numerica) return iso(Number(numerica[3]), Number(numerica[2]), Number(numerica[1]));
  const extenso = data.match(/^(\d{1,2})º? de ([a-z]+) de (\d{4})$/);
  return extenso ? iso(Number(extenso[3]), MESES.indexOf(extenso[2]!) + 1, Number(extenso[1])) : null;
}

/** Prazo em meses vence no dia de igual número (Código Civil, art. 132, § 3º). */
function somarMeses(inicio: string, meses: number): string | null {
  const [a, m, d] = inicio.split('-').map(Number) as [number, number, number];
  const total = m - 1 + meses;
  const ano = a + Math.floor(total / 12);
  const mes = (total % 12) + 1;
  // Sem o dia no mês de chegada, vence no primeiro dia seguinte.
  return iso(ano, mes, d) ?? iso(mes === 12 ? ano + 1 : ano, (mes % 12) + 1, 1);
}

/** Vencimento (AAAA-MM-DD) indicado no texto, ou null se não houver indicação única. */
export function vencimentoDoTexto(texto: string, inicio: string): string | null {
  const t = normalizar(texto);
  const datas = new Set<string>();
  for (const achado of t.matchAll(FIM)) {
    const data = paraIso(achado[1]!);
    if (data && data > inicio) datas.add(data);
  }
  // Data expressa prevalece; a duração só é usada quando não há data de término.
  if (datas.size === 0 && /^\d{4}-\d{2}-\d{2}$/.test(inicio)) {
    for (const achado of t.matchAll(DURACAO)) {
      const data = somarMeses(inicio, Number(achado[1]) * (achado[2]!.startsWith('ano') ? 12 : 1));
      if (data && data > inicio) datas.add(data);
    }
  }
  return datas.size === 1 ? [...datas][0]! : null;
}

/** Lê o PDF e devolve o vencimento; null se o arquivo não puder ser lido. */
export async function vencimentoDoPdf(dados: Buffer, inicio: string): Promise<string | null> {
  try {
    const linhas = await linhasDoPdf(dados);
    return vencimentoDoTexto(linhas.map((celulas) => celulas.join(' ')).join(' '), inicio);
  } catch {
    return null;
  }
}
