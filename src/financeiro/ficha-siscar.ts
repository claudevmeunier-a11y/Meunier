import { textoComLayout } from '../fiscal/pdf';
import type { BoletoCompetencia } from './boleto';

/**
 * A ficha mensal da administradora: um PDF que traz o boleto da unidade e, junto,
 * a prestação de contas de dois meses antes.
 *
 * Só o boleto é lido aqui. O demonstrativo tem leitor próprio, que já recebe os
 * dados da planilha, e misturar os dois num arquivo só faria um ler o layout do
 * outro.
 *
 * O que se procura:
 *
 *   Discriminação das Verbas
 *     TAXA ASSOCIATIVA                 766,44
 *     FUNDO DE RESERVA                  38,32
 *     INVESTIMENTO                      82,62
 *     EXPANSÃO DAS QUADRAS 1/12        105,00
 *   ...
 *   Conceder desconto de R$ 88,73 para pagamento até 20/12/2026
 *
 * O nome do aporte muda com a obra — foi "RECUP. DAS REPRESAS" até março e virou
 * "EXPANSÃO DAS QUADRAS" em maio —, então ele não pode ser procurado por nome:
 * é o que sobra depois das três verbas fixas.
 */

export type FichaLida = {
  boleto: BoletoCompetencia;
  /** Vencimento impresso, AAAA-MM-DD. É ele que diz de que mês é o boleto. */
  vencimento: string;
  /** Rótulo do aporte, como veio: "EXPANSÃO DAS QUADRAS 1/12". Vazio se não houver. */
  rotuloAporte: string;
  /** Período da prestação de contas que acompanha a ficha, AAAA-MM. */
  competenciaDoDemonstrativo: string | null;
};

const TAXA = /^TAXA\s+ASSOCIATIVA$/i;
const RESERVA = /^FUNDO\s+DE\s+RESERVA$/i;
const INVESTIMENTO = /^INVESTIMENTO$/i;

/** "1.234,56" → 1234.56. Devolve null para o que não for um valor. */
export function valorBr(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^-?[\d.]+,\d{2}$/.test(limpo)) return null;
  const n = Number(limpo.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** "20/12/2026" → "2026-12-20". */
export function dataBr(texto: string): string | null {
  const m = texto.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  const [, dia, mes, ano] = m;
  const n = Number(mes);
  if (n < 1 || n > 12) return null;
  return `${ano}-${mes}-${dia}`;
}

/** As linhas entre "Discriminação das Verbas" e o fim do bloco, com nome e valor. */
export function lerVerbas(texto: string): { nome: string; valor: number }[] {
  const inicio = texto.search(/Discrimina[çc][ãa]o\s+das\s+Verbas/i);
  if (inicio < 0) return [];
  const verbas: { nome: string; valor: number }[] = [];
  for (const linha of texto.slice(inicio).split('\n').slice(1)) {
    // A linha é "NOME    valor". O valor termina a linha; o nome é o resto.
    const m = linha.match(/^\s*(\S.*?)\s{2,}(-?[\d.]+,\d{2})\s*$/);
    if (!m) {
      // Uma linha em branco ou de outra coisa encerra o bloco, mas só depois de
      // ter começado: o espaçamento do PDF às vezes deixa linhas vazias antes.
      if (verbas.length > 0 && linha.trim() !== '' && !/^\s*$/.test(linha)) break;
      continue;
    }
    const valor = valorBr(m[2]!);
    if (valor === null) break;
    verbas.push({ nome: m[1]!.trim(), valor });
    if (verbas.length >= 12) break;
  }
  return verbas;
}

/**
 * Lê a ficha. Devolve null quando o PDF não é uma ficha da Siscar ou quando lhe
 * falta o essencial — melhor não ler do que cadastrar um valor adivinhado.
 */
export async function lerFicha(pdf: Buffer): Promise<FichaLida | null> {
  const texto = await textoComLayout(pdf);
  const verbas = lerVerbas(texto);
  if (verbas.length === 0) return null;

  const achar = (padrao: RegExp) => verbas.find((v) => padrao.test(v.nome))?.valor ?? 0;
  const taxa = achar(TAXA);
  if (taxa <= 0) return null;

  // O que não é taxa, reserva nem investimento é o aporte da obra do momento.
  const resto = verbas.filter((v) => !TAXA.test(v.nome) && !RESERVA.test(v.nome) && !INVESTIMENTO.test(v.nome));
  const aporte = resto.reduce((t, v) => t + v.valor, 0);

  const desconto = texto.match(/Conceder\s+desconto\s+de\s+R\$\s*([\d.]+,\d{2})/i);
  const vencimento = texto.match(/Conceder[^\n]*?at[ée]\s+(\d{2}\/\d{2}\/\d{4})/i)
    ?? texto.match(/Vencimento[^\n]*?(\d{2}\/\d{2}\/\d{4})/i);
  const venc = vencimento ? dataBr(vencimento[1]!) : null;
  if (!venc) return null;

  const periodo = texto.match(/Presta[çc][ãa]o\s+de\s+Contas\s+(\d{2}\/\d{2}\/\d{4})/i);
  const inicioDoPeriodo = periodo ? dataBr(periodo[1]!) : null;

  return {
    boleto: {
      // A competência do boleto é o mês em que ele vence: é esse boleto que gera
      // a receita daquele mês.
      competencia: venc.slice(0, 7),
      taxa,
      fundoReserva: achar(RESERVA),
      investimento: achar(INVESTIMENTO),
      aporte,
      descontoPontualidade: desconto ? (valorBr(desconto[1]!) ?? 0) : 0,
    },
    vencimento: venc,
    rotuloAporte: resto.map((v) => v.nome).join(' · '),
    competenciaDoDemonstrativo: inicioDoPeriodo ? inicioDoPeriodo.slice(0, 7) : null,
  };
}
