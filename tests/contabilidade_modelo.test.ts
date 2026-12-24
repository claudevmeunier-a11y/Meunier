import { describe, expect, it } from 'vitest';
import {
  ErroContabil,
  montarBalanco,
  montarBalancete,
  montarResultado,
  saldoPorNatureza,
  validarLancamento,
  type Lancamento,
} from '../src/contabilidade/modelo.js';
import { PLANO_CONTABIL } from '../src/contabilidade/plano-contabil.js';
import { converterDemonstrativo } from '../src/contabilidade/conversao.js';
import type { DadosDemonstrativo } from '../src/financeiro/modelo.js';

const base = (partidas: Lancamento['partidas']): Lancamento => ({
  competencia: '2026-10',
  data: '2026-10-31',
  historico: 'Teste',
  origem: 'manual',
  partidas,
});

describe('plano de contas contábil', () => {
  it('tem códigos únicos e grupos coerentes com o código', () => {
    expect(new Set(PLANO_CONTABIL.map((c) => c.codigo)).size).toBe(PLANO_CONTABIL.length);
    for (const c of PLANO_CONTABIL) {
      const esperado = c.codigo.startsWith('2.3')
        ? 'patrimonio'
        : ({ '1': 'ativo', '2': 'passivo', '4': 'receita', '5': 'despesa' } as const)[c.codigo[0]!];
      expect(c.grupo, c.codigo).toBe(esperado);
    }
  });

  it('só as contas folha recebem lançamento', () => {
    for (const c of PLANO_CONTABIL) {
      const temFilho = PLANO_CONTABIL.some((o) => o.codigo.startsWith(`${c.codigo}.`));
      expect(c.aceitaLancamento, c.codigo).toBe(!temFilho);
    }
  });
});

describe('partida dobrada', () => {
  it('aceita um lançamento que fecha', () => {
    const l = base([
      { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 10000 },
      { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 10000 },
    ]);
    expect(() => validarLancamento(l, PLANO_CONTABIL)).not.toThrow();
  });

  it('recusa quando débito e crédito não batem', () => {
    const l = base([
      { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 10000 },
      { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 9999 },
    ]);
    expect(() => validarLancamento(l, PLANO_CONTABIL)).toThrow(ErroContabil);
  });

  it('recusa lançamento em conta de agrupamento', () => {
    const l = base([
      { conta: '5.1', tipo: 'debito', valorCentavos: 100 },
      { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 100 },
    ]);
    expect(() => validarLancamento(l, PLANO_CONTABIL)).toThrow(/agrupamento/);
  });

  it('recusa conta inexistente, data fora da competência e histórico vazio', () => {
    expect(() =>
      validarLancamento(base([
        { conta: '9.9.9.99', tipo: 'debito', valorCentavos: 100 },
        { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 100 },
      ]), PLANO_CONTABIL),
    ).toThrow(/não existe/);
    expect(() =>
      validarLancamento({ ...base([
        { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 100 },
        { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 100 },
      ]), data: '2026-11-03' }, PLANO_CONTABIL),
    ).toThrow(/não pertence/);
    expect(() =>
      validarLancamento({ ...base([
        { conta: '5.4.1.01', tipo: 'debito', valorCentavos: 100 },
        { conta: '1.1.1.02', tipo: 'credito', valorCentavos: 100 },
      ]), historico: '   ' }, PLANO_CONTABIL),
    ).toThrow(/histórico/);
  });

  it('saldo respeita a natureza da conta', () => {
    const despesa = PLANO_CONTABIL.find((c) => c.codigo === '5.4.1.01')!;
    const receita = PLANO_CONTABIL.find((c) => c.codigo === '4.1.1.01')!;
    expect(saldoPorNatureza(despesa, 1000, 200)).toBe(800);
    expect(saldoPorNatureza(receita, 200, 1000)).toBe(800);
  });
});

describe('balancete e demonstrações', () => {
  const movimento = [
    { conta: '4.1.1.01', debitos: 0, creditos: 100000 },
    { conta: '4.1.1.02', debitos: 11000, creditos: 0 },
    { conta: '5.1.1.01', debitos: 50000, creditos: 0 },
    { conta: '5.4.1.01', debitos: 20000, creditos: 0 },
    { conta: '1.1.1.02', debitos: 100000, creditos: 70000 },
  ];

  it('soma os grupos a partir das contas folha', () => {
    const b = montarBalancete(PLANO_CONTABIL, movimento);
    expect(b.find((l) => l.codigo === '4.1')?.saldo).toBe(89000); // 100000 menos o desconto
    expect(b.find((l) => l.codigo === '5.1')?.saldo).toBe(50000);
    expect(b.find((l) => l.codigo === '1.1')?.saldo).toBe(30000);
  });

  it('o resultado separa operação, financeiro e outras receitas', () => {
    const r = montarResultado(montarBalancete(PLANO_CONTABIL, movimento));
    expect(r.receitasSemRestricao).toBe(89000);
    expect(r.totalDespesas).toBe(70000);
    expect(r.resultadoOperacional).toBe(19000);
    expect(r.superavit).toBe(19000);
  });

  it('captação com restrição não entra no resultado', () => {
    const comFundo = [...movimento, { conta: '4.2.1', debitos: 0, creditos: 500000 }];
    const r = montarResultado(montarBalancete(PLANO_CONTABIL, comFundo));
    expect(r.receitasSemRestricao).toBe(89000);
    expect(r.superavit).toBe(19000);
  });

  it('o balanço fecha quando o superávit entra no patrimônio social', () => {
    // Receita de 1.000 recebida, despesa de 700 paga: sobra 300 em caixa e 300 de superávit.
    const completo = [
      { conta: '4.1.1.01', debitos: 0, creditos: 100000 },
      { conta: '5.1.1.01', debitos: 70000, creditos: 0 },
      { conta: '1.1.1.02', debitos: 100000, creditos: 70000 },
    ];
    const b = montarBalancete(PLANO_CONTABIL, completo);
    const r = montarResultado(b);
    const bal = montarBalanco(b, r.superavit);
    expect(bal.totalAtivo).toBe(30000);
    expect(bal.patrimonioSocial).toBe(30000);
    expect(bal.fecha).toBe(true);
  });

  it('não fecha quando falta a contrapartida de um lançamento', () => {
    const torto = [{ conta: '5.1.1.01', debitos: 70000, creditos: 0 }];
    const b = montarBalancete(PLANO_CONTABIL, torto);
    expect(montarBalanco(b, montarResultado(b).superavit).fecha).toBe(false);
  });
});

describe('conversão do demonstrativo', () => {
  const dados: DadosDemonstrativo = {
    contas: [],
    receitas: [
      { nome: 'Taxa associativa do mês', valor: 1000 },
      { nome: 'Desconto de pontualidade', valor: -100 },
      { nome: 'Fundo de investimento', valor: 200 },
    ],
    despesas: [
      { nome: 'PESSOAL', itens: [{ nome: 'Salários Func', valor: 400 }] },
      { nome: 'DESPESAS COM BENFEITORIAS', itens: [{ nome: 'Benfeitoria - Portaria', valor: 300 }] },
      { nome: 'OUTRAS DESPESAS', itens: [{ nome: 'Financ Equip Painel Solar', valor: 50 }] },
    ],
  };

  it('gera lançamentos que fecham', () => {
    const { lancamentos, semDestino } = converterDemonstrativo('2026-10', dados);
    expect(semDestino).toEqual([]);
    expect(lancamentos).toHaveLength(2);
    for (const l of lancamentos) expect(() => validarLancamento(l, PLANO_CONTABIL)).not.toThrow();
  });

  it('obra vai ao imobilizado e amortização baixa o passivo', () => {
    const { lancamentos } = converterDemonstrativo('2026-10', dados);
    const despesas = lancamentos.find((l) => l.referencia === 'despesas-2026-10')!;
    const contas = Object.fromEntries(despesas.partidas.map((p) => [p.conta, p.valorCentavos]));
    expect(contas['1.2.2.09']).toBe(30000); // benfeitoria da portaria: imobilizado
    expect(contas['2.1.4.01']).toBe(5000); // parcela do financiamento: passivo
    expect(contas['5.1.1.01']).toBe(40000); // salários: despesa
  });

  it('captação com restrição é creditada no fundo, não em receita de custeio', () => {
    const { lancamentos } = converterDemonstrativo('2026-10', dados);
    const receitas = lancamentos.find((l) => l.referencia === 'receitas-2026-10')!;
    const fundo = receitas.partidas.find((p) => p.conta === '4.2.2');
    expect(fundo?.tipo).toBe('credito');
    expect(fundo?.valorCentavos).toBe(20000);
  });

  it('o desconto de pontualidade entra como redutora, em débito', () => {
    const { lancamentos } = converterDemonstrativo('2026-10', dados);
    const receitas = lancamentos.find((l) => l.referencia === 'receitas-2026-10')!;
    const desconto = receitas.partidas.find((p) => p.conta === '4.1.1.02');
    expect(desconto?.tipo).toBe('debito');
    expect(desconto?.valorCentavos).toBe(10000);
  });

  /**
   * Regressão: o mapa de receitas nasceu incompleto e nove linhas que aparecem em todo
   * demonstrativo da associação ficavam de fora, o que fazia o caixa escriturado divergir
   * do resultado do mês. Cada nome abaixo veio dos demonstrativos reais de 2026.
   */
  it('cobre todas as receitas que os demonstrativos trazem', () => {
    const reais = [
      'Taxa associativa do mês', 'Desconto de pontualidade', 'Taxas em atraso recebidas',
      'Juros de cobrança', 'Multas de cobrança', 'Atualização monetária',
      'Locação do Golden Gourmet e quiosques', 'Locação de espaço comercial',
      'Taxa extraordinária', 'Contribuição ao Fundo de Reserva', 'Fundo de investimento',
      'Rendimento das aplicações', 'Rendimento do Fundo de Reserva', 'Rendimento do fundo do 13º',
      'Indenização de seguro', 'Honorários advocatícios a repassar',
      'Honorários advocatícios repassados', 'Juros recebidos', 'Publicidade',
      'Recuperação de custas advocatícias', 'Recuperação de despesas',
      'Tags e cartões de acesso', 'Taxa de análise de projetos',
      'Arrecadação para eventos', 'Créditos e outros',
    ];
    const { lancamentos } = converterDemonstrativo('2026-10', {
      contas: [],
      receitas: reais.map((nome) => ({ nome, valor: 100 })),
      despesas: [],
    });
    const receitas = lancamentos.find((l) => l.referencia === 'receitas-2026-10')!;
    // Nenhuma cai na conta transitória, e o lançamento fecha.
    expect(receitas.partidas.some((p) => p.conta === '5.9.9.99')).toBe(false);
    expect(() => validarLancamento(receitas, PLANO_CONTABIL)).not.toThrow();
    // O caixa recebe a soma de todas elas.
    const caixa = receitas.partidas.find((p) => p.conta === '1.1.1.02');
    expect(caixa?.valorCentavos).toBe(reais.length * 10000);
  });

  it('conta desconhecida não quebra a conversão', () => {
    const comNova: DadosDemonstrativo = {
      ...dados,
      despesas: [...dados.despesas, { nome: 'NOVO', itens: [{ nome: 'Conta inédita', valor: 10 }] }],
    };
    const { lancamentos, semDestino } = converterDemonstrativo('2026-10', comNova);
    expect(semDestino).toEqual(['Conta inédita']);
    for (const l of lancamentos) expect(() => validarLancamento(l, PLANO_CONTABIL)).not.toThrow();
  });
});
