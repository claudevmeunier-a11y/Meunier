import { describe, expect, it } from 'vitest';
import { escolherRecorte, montarPainel } from '../src/financeiro/painel-tesouraria.js';
import type { Demonstrativo } from '../src/financeiro/modelo.js';
import type { ContaPlano, LinhaDePara } from '../src/financeiro/plano.js';

/**
 * Painel da tesouraria: os números que sustentam a decisão de reajuste.
 * Tudo com dados inventados, pequenos e redondos, para a conta ser conferível à mão.
 */

const plano: ContaPlano[] = [
  { codigo: '3.1.01', nome: 'Pessoal', bloco: 'custeio', agrupamento: 'Pessoal', observacao: '' },
  { codigo: '3.1.21', nome: 'Vigilância', bloco: 'custeio', agrupamento: 'Serviços', observacao: '' },
  { codigo: '3.1.41', nome: 'Energia', bloco: 'custeio', agrupamento: 'Utilidades', observacao: '' },
  { codigo: '3.2.01', nome: 'Obra', bloco: 'investimento', agrupamento: 'Investimento', observacao: '' },
  // A classificação exige a conta transitória, para onde vai o que ainda não tem destino.
  { codigo: '3.9.99', nome: 'A classificar', bloco: 'custeio', agrupamento: 'A classificar', observacao: '' },
];

const dePara: LinhaDePara[] = [
  { contaOrigem: 'Salários', codigoDestino: '3.1.01', centroCustoPadrao: 'CC15', observacao: '' },
  { contaOrigem: 'Portaria', codigoDestino: '3.1.21', centroCustoPadrao: 'CC02', observacao: '' },
  { contaOrigem: 'Luz', codigoDestino: '3.1.41', centroCustoPadrao: 'CC99', observacao: '' },
  { contaOrigem: 'Portaria dos fundos', codigoDestino: '3.2.01', centroCustoPadrao: 'CC01', observacao: '' },
];

/** Mês com taxa 1000, investimento 100, extraordinárias 100, fundo de reserva 200 e custeio 1200. */
const mes = (competencia: string, taxa = 1000, custeioPessoal = 600): Demonstrativo => ({
  competencia,
  contas: [],
  receitas: [
    { nome: 'Taxa associativa do mês', valor: taxa },
    { nome: 'Fundo de investimento', valor: 100 },
    { nome: 'Locação do Golden Gourmet e quiosques', valor: 100 },
    { nome: 'Contribuição ao Fundo de Reserva', valor: 200 },
  ],
  despesas: [
    { nome: 'PESSOAL', itens: [{ nome: 'Salários', valor: custeioPessoal }] },
    { nome: 'SERVIÇOS', itens: [{ nome: 'Portaria', valor: 400 }] },
    { nome: 'UTILIDADES', itens: [{ nome: 'Luz', valor: 200 }] },
    { nome: 'OBRAS', itens: [{ nome: 'Portaria dos fundos', valor: 5000 }] },
  ],
});

describe('painel da tesouraria', () => {
  it('a taxa e a verba de investimento contam juntas, e o investimento gasto fica de fora', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    const m = p.meses[0]!;
    expect(m.custeio).toBe(1200); // a obra de 5000 fica de fora do custeio
    expect(m.investimento).toBe(5000);
    expect(m.receitaOrdinaria).toBe(1000);
    expect(m.verbaInvestimento).toBe(100);
    expect(m.receitaUnificada).toBe(1100);
    // 1100 de 1200: a arrecadação quase cobre.
    expect(m.cobertura).toBeCloseTo(91.67, 1);
  });

  it('a sobra do mês fecha com a cobertura do próprio mês', () => {
    // A cobertura compara a receita unificada com o custeio; o resultado tinha de
    // comparar os mesmos dois números. Com 1100 contra 1200, cobertura abaixo de
    // 100 e sobra negativa dizem a mesma coisa.
    const m = montarPainel([mes('2026-01')], plano, dePara, 10).meses[0]!;
    expect(m.sobraUnificada).toBe(-100);
    expect(m.cobertura! < 100).toBe(true);
    expect(m.sobraUnificada < 0).toBe(true);
  });

  it('as sobras dos meses somam a sobra do período', () => {
    // Os dez meses da tela somavam negativo sob um total positivo, porque o mês
    // contava só a taxa e o período contava taxa mais investimento.
    const p = montarPainel([mes('2026-01'), mes('2026-02', 1300)], plano, dePara, 10);
    const somaDosMeses = p.meses.reduce((t, m) => t + m.sobraUnificada, 0);
    expect(somaDosMeses).toBeCloseTo(p.exercicio.resultadoOperacional, 2);
  });

  it('o fundo de reserva fica fora da arrecadação que paga a operação', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    const m = p.meses[0]!;
    expect(m.fundoDeReserva).toBe(200);
    expect(m.receitaUnificada).toBe(1100); // não soma os 200 do fundo
    expect(m.receitaExtraordinaria).toBe(100); // locação
    // Com a extraordinária somada, fecha exatamente.
    expect(m.coberturaTotal).toBeCloseTo(100, 5);
  });

  it('mostra quanto do custeio não é pago pela arrecadação', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    // Faltam 100 de 1200 de custeio: 8,33%.
    expect(p.meses[0]!.dependenciaExtraordinaria).toBeCloseTo(8.33, 1);
  });

  it('quando a arrecadação cobre o custeio, não há dependência', () => {
    const p = montarPainel([mes('2026-01', 2000)], plano, dePara, 10);
    expect(p.meses[0]!.dependenciaExtraordinaria).toBe(0);
    expect(p.meses[0]!.cobertura).toBeCloseTo(175, 1);
  });

  it('divide custeio e arrecadação pelas unidades', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    expect(p.meses[0]!.custeioPorUnidade).toBe(120);
    expect(p.meses[0]!.taxaPorUnidade).toBe(110); // taxa mais investimento
  });

  it('o reajuste de equilíbrio é a diferença sobre o que se paga hoje', () => {
    const p = montarPainel([mes('2026-01'), mes('2026-02')], plano, dePara, 10);
    // Arrecadação 2200, custeio 2400: faltam 200, ou 9,09% sobre 2200.
    expect(p.exercicio.reajusteParaEquilibrio).toBeCloseTo(9.09, 1);
    expect(p.exercicio.deficitMensalMedio).toBe(-100);
  });

  it('não propõe reajuste quando a arrecadação já cobre o custeio', () => {
    const p = montarPainel([mes('2026-01', 2000)], plano, dePara, 10);
    expect(p.exercicio.reajusteParaEquilibrio).toBeLessThan(0);
    expect(p.exercicio.deficitMensalMedio).toBeGreaterThan(0);
  });

  it('a composição do custeio soma 100% e vem do maior para o menor', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    expect(p.composicao.map((c) => c.nome)).toEqual(['Pessoal', 'Serviços', 'Utilidades']);
    expect(p.composicao.reduce((t, c) => t + c.participacao, 0)).toBeCloseTo(100, 5);
    expect(p.composicao[0]).toMatchObject({ nome: 'Pessoal', valor: 600, participacao: 50 });
  });

  it('acumula o exercício mês a mês', () => {
    const p = montarPainel([mes('2026-02'), mes('2026-01')], plano, dePara, 10);
    expect(p.meses.map((m) => m.competencia)).toEqual(['2026-01', '2026-02']); // ordena sozinho
    expect(p.exercicio.custeio).toBe(2400);
    expect(p.exercicio.receitaOrdinaria).toBe(2000);
    expect(p.exercicio.verbaInvestimento).toBe(200);
    expect(p.exercicio.receitaUnificada).toBe(2200);
    expect(p.exercicio.resultadoOperacional).toBe(-200);
    // A média por unidade é mensal, não do acumulado.
    expect(p.exercicio.custeioPorUnidade).toBe(120);
  });

  it('a variação do custeio aparece entre os meses', () => {
    const p = montarPainel([mes('2026-01'), mes('2026-02', 1000, 900)], plano, dePara, 10);
    expect(p.meses[0]!.custeio).toBe(1200);
    expect(p.meses[1]!.custeio).toBe(1500);
  });

  it('aguenta exercício sem nenhum mês escriturado', () => {
    const p = montarPainel([], plano, dePara, 10);
    expect(p.meses).toEqual([]);
    expect(p.exercicio.custeio).toBe(0);
    expect(p.exercicio.cobertura).toBeNull();
    expect(p.composicao).toEqual([]);
  });

  it('não divide por zero quando não há unidades cadastradas', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 0);
    expect(p.meses[0]!.custeioPorUnidade).toBeNull();
    expect(p.meses[0]!.taxaPorUnidade).toBeNull();
    expect(p.exercicio.custeioPorUnidade).toBeNull();
  });
});

describe('coerência entre o percentual e os valores por unidade', () => {
  it('o consumo é o custo da unidade dividido pelo que ela paga', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    const { custeioPorUnidade, taxaPorUnidade, consumoDaReceita } = p.exercicio;
    // Os três cartões da tela dizem a mesma coisa: dois em reais, um em percentual.
    const pelaUnidade = ((custeioPorUnidade as number) / (taxaPorUnidade as number)) * 100;
    expect(consumoDaReceita as number).toBeCloseTo(pelaUnidade, 6);
  });

  it('é o espelho da cobertura', () => {
    const { cobertura, consumoDaReceita } = montarPainel([mes('2026-01')], plano, dePara, 10).exercicio;
    expect((cobertura as number) * (consumoDaReceita as number)).toBeCloseTo(10000, 4);
  });

  it('passa de 100% quando a operação custa mais do que entra', () => {
    // Custeio de 1800 contra 1100 de arrecadação.
    const p = montarPainel([mes('2026-01', 1000, 1200)], plano, dePara, 10);
    expect(p.exercicio.consumoDaReceita as number).toBeGreaterThan(100);
    expect(p.exercicio.cobertura as number).toBeLessThan(100);
  });

  it('fica abaixo de 100% quando sobra', () => {
    // Taxa de 2000: arrecadação de 2100 contra custeio de 1200.
    const p = montarPainel([mes('2026-01', 2000)], plano, dePara, 10);
    expect(p.exercicio.consumoDaReceita as number).toBeCloseTo(57.14, 1);
  });
});

describe('diferença por unidade', () => {
  it('é o que a unidade paga menos o que ela custa', () => {
    const { taxaPorUnidade, custeioPorUnidade, diferencaPorUnidade } =
      montarPainel([mes('2026-01')], plano, dePara, 10).exercicio;
    // A conta que o leitor faz de cabeça com os dois cartões tem de bater.
    expect(diferencaPorUnidade).toBe((taxaPorUnidade as number) - (custeioPorUnidade as number));
  });

  it('é negativa quando falta, e esse é o valor que falta na taxa de cada um', () => {
    // Custeio de 1800 contra 1100 de arrecadação, em 10 unidades.
    const p = montarPainel([mes('2026-01', 1000, 1200)], plano, dePara, 10);
    expect(p.exercicio.diferencaPorUnidade as number).toBeLessThan(0);
    expect(p.exercicio.diferencaPorUnidade).toBe(110 - 180);
  });

  it('é positiva quando sobra', () => {
    const p = montarPainel([mes('2026-01', 2000)], plano, dePara, 10);
    expect(p.exercicio.diferencaPorUnidade as number).toBeGreaterThan(0);
  });

  it('não existe sem unidades cadastradas', () => {
    expect(montarPainel([mes('2026-01')], plano, dePara, 0).exercicio.diferencaPorUnidade).toBeNull();
  });
});

describe('composição em três níveis', () => {
  it('cada grupo traz as contas dentro dele', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    const pessoal = p.composicao.find((g) => g.nome === 'Pessoal')!;
    expect(pessoal.valor).toBe(600);
    expect(pessoal.contas).toHaveLength(1);
    expect(pessoal.contas[0]!.codigo).toBe('3.1.01');
    expect(pessoal.contas[0]!.valor).toBe(600);
  });

  it('a conta traz os lançamentos como a administradora os escreve', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    const conta = p.composicao.find((g) => g.nome === 'Pessoal')!.contas[0]!;
    expect(conta.lancamentos).toEqual([{ nome: 'Salários', valor: 600 }]);
  });

  it('as contas de um grupo somam o grupo, e os grupos somam o custeio', () => {
    // É a conta que o leitor refaz ao abrir a barra: se não fechar, ele perde a
    // confiança no painel inteiro.
    const p = montarPainel([mes('2026-01'), mes('2026-02', 1000, 900)], plano, dePara, 10);
    for (const g of p.composicao) {
      const somaDasContas = g.contas.reduce((s, c) => s + c.valor, 0);
      expect(somaDasContas).toBeCloseTo(g.valor, 2);
      for (const c of g.contas) {
        const somaDosLancamentos = c.lancamentos.reduce((s, l) => s + l.valor, 0);
        expect(somaDosLancamentos).toBeCloseTo(c.valor, 2);
      }
    }
    const somaDosGrupos = p.composicao.reduce((s, g) => s + g.valor, 0);
    expect(somaDosGrupos).toBeCloseTo(p.exercicio.custeio, 2);
  });

  it('soma os meses, em vez de mostrar só o último', () => {
    const p = montarPainel([mes('2026-01'), mes('2026-02')], plano, dePara, 10);
    expect(p.composicao.find((g) => g.nome === 'Pessoal')!.contas[0]!.valor).toBe(1200);
  });

  it('o investimento fica fora: a composição é do custeio', () => {
    const p = montarPainel([mes('2026-01')], plano, dePara, 10);
    expect(p.composicao.some((g) => g.nome === 'Investimento')).toBe(false);
  });
});

describe('consumo da receita', () => {
  it('é o inverso da cobertura, e é o que a tela mostra', () => {
    // 1100 de receita contra 1200 de custeio: a receita cobre 91,7% do custeio,
    // e o custeio come 109,1% da receita. São o mesmo mês dito ao contrário, e a
    // tela fala só na segunda medida.
    const m = montarPainel([mes('2026-01')], plano, dePara, 10).meses[0]!;
    expect(m.cobertura).toBeCloseTo(91.67, 1);
    expect(m.consumoDaReceita).toBeCloseTo(109.09, 1);
  });

  it('um mês que sobra consome menos de 100', () => {
    // Custeio de 900 (600 vira 300 de pessoal) contra 1100 de receita.
    const m = montarPainel([mes('2026-01', 1000, 300)], plano, dePara, 10).meses[0]!;
    expect(m.custeio).toBe(900);
    expect(m.consumoDaReceita).toBeCloseTo(81.82, 1);
    expect(m.sobraUnificada).toBe(200);
  });

  it('sem receita não há consumo a medir', () => {
    const semReceita = { ...mes('2026-01'), receitas: [] };
    expect(montarPainel([semReceita], plano, dePara, 10).meses[0]!.consumoDaReceita).toBeNull();
  });
});

describe('origem dos recursos', () => {
  /** O mês do fixture, mais um aporte de obra aprovado em assembleia. */
  const comAporte = (): Demonstrativo => {
    const d = mes('2026-01');
    return { ...d, receitas: [...d.receitas, { nome: 'Taxa extraordinária', valor: 300 }] };
  };

  it('o aporte aparece no exercício, em vez de sumir da conta', () => {
    const p = montarPainel([comAporte()], plano, dePara, 10);
    expect(p.exercicio.aporte).toBe(300);
  });

  it('as origens somam tudo o que entrou', () => {
    // O painel "de onde vem o dinheiro" mostra estas quatro linhas. Se elas não
    // somam a receita do demonstrativo, há dinheiro que entrou e não aparece em
    // lugar nenhum — foi o que aconteceu com o aporte.
    const e = montarPainel([comAporte()], plano, dePara, 10).exercicio;
    const origens = e.receitaUnificada + e.receitaExtraordinaria + e.fundoDeReserva + e.aporte;
    // 1000 de taxa, 100 de investimento, 100 de locação, 200 de reserva, 300 de aporte.
    expect(origens).toBe(1700);
  });

  it('sem aporte no mês, a linha fica zerada e a conta continua fechando', () => {
    const e = montarPainel([mes('2026-01')], plano, dePara, 10).exercicio;
    expect(e.aporte).toBe(0);
    expect(e.receitaUnificada + e.receitaExtraordinaria + e.fundoDeReserva + e.aporte).toBe(1400);
  });
});

describe('recorte do painel', () => {
  const publicados = ['2026-01', '2026-02', '2026-03'];

  it('aceita uma competência publicada', () => {
    expect(escolherRecorte(publicados, '2026-02')).toBe('2026-02');
  });

  it('sem pedido, mostra o período inteiro', () => {
    expect(escolherRecorte(publicados, undefined)).toBe('');
    expect(escolherRecorte(publicados, '')).toBe('');
  });

  it('um mês que não existe volta ao período inteiro, em vez de dar tela vazia', () => {
    // Link guardado de um mês que saiu do ar, ou query editada à mão.
    expect(escolherRecorte(publicados, '2025-12')).toBe('');
    expect(escolherRecorte(publicados, 'qualquer coisa')).toBe('');
  });
});
