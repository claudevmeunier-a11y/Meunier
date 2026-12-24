import type { Demonstrativo } from './modelo';
import type { ContaPlano, LinhaDePara } from './plano';
import { classificar } from './classificacao';
import { calcularIndicadores, type IndicadoresMes } from './indicadores';

/**
 * Painel de decisão da tesouraria. Responde a uma pergunta que o demonstrativo da
 * administradora não responde: a taxa associativa paga o custo de manter a associação
 * funcionando? E, se não paga, de onde vem a diferença?
 *
 * Tudo aqui deriva da classificação já conferida — nada é estimado.
 */

export type MesPainel = IndicadoresMes & {
  competencia: string;
  /** Receita que não é taxa associativa nem captação com restrição. */
  receitaAcessoria: number;
  /** Cobertura considerando também a receita acessória. */
  coberturaTotal: number | null;
  /** Quanto do custeio é pago por receita que não a taxa. */
  dependenciaAcessoria: number | null;
  /** Receita da taxa dividida pelas unidades: o que cada uma paga, em média. */
  taxaPorUnidade: number | null;
  /** Composição do custeio por bloco do plano gerencial. */
  porAgrupamento: { nome: string; valor: number }[];
};

export type PainelTesouraria = {
  meses: MesPainel[];
  unidades: number;
  /** Totais do exercício, somando as competências escrituradas. */
  exercicio: {
    receitaOrdinaria: number;
    receitaAcessoria: number;
    custeio: number;
    investimento: number;
    recursosDeFundo: number;
    resultadoOperacional: number;
    coberturaDaTaxa: number | null;
    custeioPorUnidade: number | null;
    taxaPorUnidade: number | null;
    /** Diferença média por mês entre o que a taxa arrecada e o que o custeio consome. */
    deficitMensalMedio: number;
    /** Reajuste que zeraria o déficit de custeio, em percentual sobre a taxa atual. */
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

      // O que sobra depois da taxa e das captações com restrição: locação, ressarcimento,
      // rendimento, taxa de serviço. Receita que existe, mas que não se pode contar como certa.
      const acessoria =
        receitaTotal(d)
        - centavos(base.receitaOrdinaria)
        - centavos(base.receitaExtraordinaria)
        - centavos(base.recursosDeFundo);

      const custeioC = centavos(base.custeio);
      const ordinariaC = centavos(base.receitaOrdinaria);

      // Custeio por agrupamento do plano gerencial, do maior para o menor.
      const porAgrupamento = agrupar(classificacao.linhas.filter((l) => l.bloco === 'custeio'));

      return {
        ...base,
        competencia: d.competencia,
        receitaAcessoria: reais(acessoria),
        coberturaTotal: custeioC > 0 ? ((ordinariaC + acessoria) / custeioC) * 100 : null,
        dependenciaAcessoria: custeioC > 0 ? (Math.max(0, custeioC - ordinariaC) / custeioC) * 100 : null,
        taxaPorUnidade: unidades > 0 ? reais(Math.round(ordinariaC / unidades)) : null,
        porAgrupamento,
      };
    });

  const soma = (campo: keyof IndicadoresMes | 'receitaAcessoria') =>
    somar(meses.map((m) => (m[campo] as number) ?? 0));

  const custeio = soma('custeio');
  const ordinaria = soma('receitaOrdinaria');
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
      receitaAcessoria: reais(soma('receitaAcessoria')),
      custeio: reais(custeio),
      investimento: reais(soma('investimento')),
      recursosDeFundo: reais(soma('recursosDeFundo')),
      resultadoOperacional: reais(ordinaria - custeio),
      coberturaDaTaxa: custeio > 0 ? (ordinaria / custeio) * 100 : null,
      custeioPorUnidade: unidades > 0 ? reais(Math.round(custeio / n / unidades)) : null,
      taxaPorUnidade: unidades > 0 ? reais(Math.round(ordinaria / n / unidades)) : null,
      deficitMensalMedio: reais(Math.round((ordinaria - custeio) / n)),
      // Quanto a taxa teria de subir para pagar o custeio sozinha.
      reajusteParaEquilibrio: ordinaria > 0 ? ((custeio - ordinaria) / ordinaria) * 100 : null,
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
