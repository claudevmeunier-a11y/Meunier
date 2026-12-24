import type { DadosDemonstrativo } from './modelo';
import type { Classificacao } from './classificacao';

/** Indicadores de gestão derivados da classificação. O que o demonstrativo da contabilidade não mostra:
 *  se a taxa associativa cobre o custo de manter a Associação funcionando. */

export type IndicadoresMes = {
  receitaOrdinaria: number; // taxa associativa líquida do desconto de pontualidade
  /** Aporte aprovado em assembleia para uma obra, como o das quadras. */
  aporte: number;
  recursosDeFundo: number;
  custeio: number;
  investimento: number;
  financiamento: number;
  coberturaDaTaxa: number | null; // receita ordinária ÷ custeio, em percentual; null se não houve custeio
  custeioPorUnidade: number | null;
  resultadoOperacional: number; // receita ordinária − custeio
};

/** A taxa associativa e o que vem junto dela na cobrança (atraso, juros, multa),
 *  já descontada a pontualidade. Não confundir com a receita extraordinária, que é
 *  o que entra sem estar previsto. */
const ORDINARIAS: readonly string[] = [
  'Taxa associativa do mês',
  'Desconto de pontualidade',
  'Taxas em atraso recebidas',
  'Juros de cobrança',
  'Multas de cobrança',
  'Atualização monetária',
];
/** O aporte aprovado em assembleia para uma obra. "Taxa extraordinária" era como
 *  se chamava antes, e os demonstrativos já gravados continuam usando esse nome. */
const APORTES: readonly string[] = ['Aporte', 'Taxa extraordinária'];
const FUNDOS: readonly string[] = ['Fundo de investimento', 'Contribuição ao Fundo de Reserva'];

const centavos = (v: number) => Math.round(v * 100);

const somar = (dados: DadosDemonstrativo, nomes: readonly string[]) =>
  dados.receitas.filter((r) => nomes.includes(r.nome)).reduce((t, r) => t + centavos(r.valor), 0) / 100;

export function calcularIndicadores(dados: DadosDemonstrativo, classificacao: Classificacao, unidades: number): IndicadoresMes {
  const receitaOrdinaria = somar(dados, ORDINARIAS);
  const { custeio, investimento, financiamento } = classificacao.blocos;
  return {
    receitaOrdinaria,
    aporte: somar(dados, APORTES),
    recursosDeFundo: somar(dados, FUNDOS),
    custeio,
    investimento,
    financiamento,
    coberturaDaTaxa: custeio > 0 ? (centavos(receitaOrdinaria) / centavos(custeio)) * 100 : null,
    custeioPorUnidade: unidades > 0 ? centavos(custeio) / unidades / 100 : null,
    resultadoOperacional: (centavos(receitaOrdinaria) - centavos(custeio)) / 100,
  };
}

/** Provisionamento: substitui o pagamento concentrado por 1/12 do valor anual orçado.
 *  Só muda a leitura gerencial — o caixa continua mostrando o mês em que o dinheiro saiu. */
export type DespesaAnual = { codigoConta: string; valorAnual: number };

export function provisionar(classificacao: Classificacao, anuais: DespesaAnual[]): Classificacao {
  if (anuais.length === 0) return classificacao;
  const porConta = new Map(anuais.map((a) => [a.codigoConta, a.valorAnual]));

  const linhas = classificacao.linhas.map((l) => {
    const anual = porConta.get(l.codigo);
    if (anual === undefined) return l;
    const mensal = Math.round(centavos(anual) / 12) / 100;
    return { ...l, valor: mensal };
  });

  const blocos = { ...classificacao.blocos };
  for (const l of linhas) {
    const anterior = classificacao.linhas.find((o) => o.codigo === l.codigo);
    if (!anterior || anterior.valor === l.valor) continue;
    if (l.bloco === 'custeio' || l.bloco === 'investimento' || l.bloco === 'financiamento' || l.bloco === 'passagem') {
      blocos[l.bloco] = (centavos(blocos[l.bloco]) + centavos(l.valor) - centavos(anterior.valor)) / 100;
    }
  }
  return { ...classificacao, linhas, blocos };
}
