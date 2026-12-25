import type { Demonstrativo } from './modelo';
import type { ContaPlano, LinhaDePara } from './plano';
import { classificar } from './classificacao';
import { calcularIndicadores, type IndicadoresMes } from './indicadores';
import { receitasParaBoleto, type ReceitasDaCompetencia } from './boleto';

/**
 * Painel de decisão da tesouraria. Responde a uma pergunta que o demonstrativo da
 * administradora não responde: o que o morador paga por mês cobre o custo de manter a
 * associação funcionando? E, se não cobre, de onde vem a diferença?
 *
 * A taxa associativa e a verba de investimento contam juntas, como uma receita só:
 * é o que o morador paga e o que a associação tem para operar. O fundo de reserva fica
 * de fora, porque o estatuto lhe dá destinação própria, e a taxa extraordinária também,
 * porque pertence ao projeto que a aprovou.
 *
 * Tudo aqui deriva da classificação já conferida — nada é estimado.
 */

/** Captação que o estatuto amarra ao fundo de reserva: não paga operação. */
const FUNDO_RESERVA: readonly string[] = ['Contribuição ao Fundo de Reserva'];
/** Verba de investimento: entra na receita da associação junto com a taxa. */
const VERBA_INVESTIMENTO: readonly string[] = ['Fundo de investimento'];

export type MesPainel = IndicadoresMes & {
  competencia: string;
  /** Verba de investimento do mês, que conta junto com a taxa. */
  verbaInvestimento: number;
  /** Taxa associativa mais verba de investimento: o que o morador paga para a operação. */
  receitaUnificada: number;
  /** Receita unificada sobre o custeio, em percentual. */
  cobertura: number | null;
  /**
   * Custeio sobre a receita unificada: quanto do que entrou a operação comeu.
   * É o inverso da cobertura, e é a medida que a tela usa — 114% se lê como
   * "gastou 14% a mais do que entrou", enquanto a cobertura de 88% do mesmo mês
   * se lê ao contrário e confunde quem passa os olhos.
   */
  consumoDaReceita: number | null;
  /** Captação destinada ao fundo de reserva, fora da conta de custeio. */
  fundoDeReserva: number;
  /** Receita que não é da taxa nem captação com restrição: locação, rendimento, ressarcimento. */
  receitaExtraordinaria: number;
  /** Cobertura considerando também a receita extraordinária. */
  coberturaTotal: number | null;
  /** Quanto do custeio não é pago pela receita unificada. */
  dependenciaExtraordinaria: number | null;
  /** Receita unificada dividida pelas unidades: o que cada uma paga, em média. */
  taxaPorUnidade: number | null;
  /** Composição do custeio por bloco do plano gerencial. */
  porAgrupamento: { nome: string; valor: number }[];
  /** Verbas brutas da competência, para cruzar com o boleto e achar quem pagou. */
  verbas: ReceitasDaCompetencia;
  /**
   * Receita unificada menos custeio. Difere de resultadoOperacional, que vem dos
   * indicadores e conta só a taxa: aqui a verba de investimento entra, na mesma
   * base da cobertura acima. Sem isso a linha se contradiz — cobertura de 101%
   * ao lado de um resultado negativo — e os meses não somam o total do período.
   */
  sobraUnificada: number;
};

export type PainelTesouraria = {
  meses: MesPainel[];
  unidades: number;
  /** Totais do exercício, somando as competências escrituradas. */
  exercicio: {
    receitaOrdinaria: number;
    verbaInvestimento: number;
    receitaUnificada: number;
    receitaExtraordinaria: number;
    fundoDeReserva: number;
    /**
     * Contribuição aprovada em assembleia para uma obra. Fica fora do custeio,
     * porque pertence ao projeto que a aprovou, mas é dinheiro que entrou: sem
     * esta linha a origem dos recursos não fecha com o que foi arrecadado.
     */
    aporte: number;
    custeio: number;
    investimento: number;
    resultadoOperacional: number;
    cobertura: number | null;
    custeioPorUnidade: number | null;
    taxaPorUnidade: number | null;
    /**
     * Quanto da arrecadação a operação consome, em percentual. É o espelho da
     * cobertura, e o que cabe numa barra: 100% é toda a receita do mês. Acima
     * de 100% a operação custa mais do que entra.
     */
    consumoDaReceita: number | null;
    /**
     * Diferença por unidade entre o que ela paga e o que ela custa. Positiva
     * quando sobra, negativa quando o reajuste é preciso — e é esse o valor
     * que falta na taxa de cada um.
     */
    diferencaPorUnidade: number | null;
    /** Diferença média por mês entre o que o morador paga e o que o custeio consome. */
    deficitMensalMedio: number;
    /** Reajuste que zeraria o déficit, em percentual sobre o que se paga hoje. */
    reajusteParaEquilibrio: number | null;
  };
  /** Variação do custeio por agrupamento contra a média dos meses anteriores. */
  composicao: { nome: string; valor: number; participacao: number }[];
};

const centavos = (v: number) => Math.round(v * 100);
const reais = (c: number) => c / 100;
const somar = (vs: number[]) => vs.reduce((t, v) => t + centavos(v), 0);

/** Receita total do mês, com sinal (o desconto de pontualidade já vem negativo). */
const receitaTotal = (d: Demonstrativo) => somar(d.receitas.map((r) => r.valor));
/** Soma das receitas do mês cujos nomes estão na lista. */
const somarReceitas = (d: Demonstrativo, nomes: readonly string[]) =>
  somar(d.receitas.filter((r) => nomes.includes(r.nome)).map((r) => r.valor));

export function montarPainel(
  demonstrativos: Demonstrativo[],
  plano: ContaPlano[],
  dePara: LinhaDePara[],
  unidades: number,
): PainelTesouraria {
  const meses: MesPainel[] = demonstrativos
    .slice()
    .sort((a, b) => a.competencia.localeCompare(b.competencia))
    .map((d) => {
      const classificacao = classificar(d, dePara, plano);
      const base = calcularIndicadores(d, classificacao, unidades);

      const investimentoC = somarReceitas(d, VERBA_INVESTIMENTO);
      const reservaC = somarReceitas(d, FUNDO_RESERVA);
      const ordinariaC = centavos(base.receitaOrdinaria);
      // O que o morador paga para a associação operar: a taxa e a verba de investimento.
      const unificadaC = ordinariaC + investimentoC;

      // O que entra sem estar previsto: juros, taxa de uso do Golden Gourmet,
      // rendimento de aplicação, ressarcimento. Existe, mas não se repete igual.
      const extraordinaria =
        receitaTotal(d)
        - unificadaC
        - centavos(base.aporte)
        - reservaC;

      const custeioC = centavos(base.custeio);

      // Custeio por agrupamento do plano gerencial, do maior para o menor.
      const porAgrupamento = agrupar(classificacao.linhas.filter((l) => l.bloco === 'custeio'));

      return {
        ...base,
        competencia: d.competencia,
        verbaInvestimento: reais(investimentoC),
        receitaUnificada: reais(unificadaC),
        fundoDeReserva: reais(reservaC),
        cobertura: custeioC > 0 ? (unificadaC / custeioC) * 100 : null,
        consumoDaReceita: unificadaC > 0 ? (custeioC / unificadaC) * 100 : null,
        sobraUnificada: reais(unificadaC - custeioC),
        verbas: receitasParaBoleto(d.receitas),
        receitaExtraordinaria: reais(extraordinaria),
        coberturaTotal: custeioC > 0 ? ((unificadaC + extraordinaria) / custeioC) * 100 : null,
        dependenciaExtraordinaria: custeioC > 0 ? (Math.max(0, custeioC - unificadaC) / custeioC) * 100 : null,
        taxaPorUnidade: unidades > 0 ? reais(Math.round(unificadaC / unidades)) : null,
        porAgrupamento,
      };
    });

  const soma = (campo: keyof MesPainel) => somar(meses.map((m) => (m[campo] as number) ?? 0));

  const custeio = soma('custeio');
  const ordinaria = soma('receitaOrdinaria');
  const unificada = soma('receitaUnificada');
  const n = meses.length || 1;

  // Agregado do exercício: a composição média do custeio, que é o que se leva à assembleia.
  const acumulado = new Map<string, number>();
  for (const m of meses) {
    for (const a of m.porAgrupamento) acumulado.set(a.nome, (acumulado.get(a.nome) ?? 0) + centavos(a.valor));
  }
  const composicao = [...acumulado.entries()]
    .map(([nome, valor]) => ({ nome, valor: reais(valor), participacao: custeio > 0 ? (valor / custeio) * 100 : 0 }))
    .sort((a, b) => b.valor - a.valor);

  return {
    meses,
    unidades,
    exercicio: {
      receitaOrdinaria: reais(ordinaria),
      verbaInvestimento: reais(soma('verbaInvestimento')),
      receitaUnificada: reais(unificada),
      receitaExtraordinaria: reais(soma('receitaExtraordinaria')),
      fundoDeReserva: reais(soma('fundoDeReserva')),
      aporte: reais(soma('aporte')),
      custeio: reais(custeio),
      investimento: reais(soma('investimento')),
      resultadoOperacional: reais(unificada - custeio),
      cobertura: custeio > 0 ? (unificada / custeio) * 100 : null,
      // Sem receita não há o que consumir, e dividir por zero não diria nada.
      consumoDaReceita: unificada > 0 ? (custeio / unificada) * 100 : null,
      custeioPorUnidade: unidades > 0 ? reais(Math.round(custeio / n / unidades)) : null,
      taxaPorUnidade: unidades > 0 ? reais(Math.round(unificada / n / unidades)) : null,
      // Pelos mesmos arredondamentos dos dois cartões acima, para que a conta
      // que o leitor faz de cabeça bata com a que a tela mostra.
      diferencaPorUnidade:
        unidades > 0
          ? reais(Math.round(unificada / n / unidades) - Math.round(custeio / n / unidades))
          : null,
      deficitMensalMedio: reais(Math.round((unificada - custeio) / n)),
      // Quanto o que o morador paga teria de subir para o custeio se pagar sozinho.
      reajusteParaEquilibrio: unificada > 0 ? ((custeio - unificada) / unificada) * 100 : null,
    },
    composicao,
  };
}

/** Soma as linhas de custeio pelo agrupamento que a classificação já trouxe. */
function agrupar(linhas: { agrupamento: string; valor: number }[]): { nome: string; valor: number }[] {
  const totais = new Map<string, number>();
  for (const l of linhas) {
    const nome = l.agrupamento || 'Outros';
    totais.set(nome, (totais.get(nome) ?? 0) + centavos(l.valor));
  }
  return [...totais.entries()]
    .map(([nome, valor]) => ({ nome, valor: reais(valor) }))
    .sort((a, b) => b.valor - a.valor);
}

/**
 * Qual competência o painel deve mostrar, dado o que veio na query.
 *
 * Um mês que não existe entre as publicadas volta a ser o período inteiro: um
 * link guardado de um mês que saiu do ar não deve virar tela vazia nem erro.
 */
export function escolherRecorte(publicados: string[], pedido: string | undefined): string {
  return pedido && publicados.includes(pedido) ? pedido : '';
}
