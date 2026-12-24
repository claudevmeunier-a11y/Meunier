import { describe, expect, it } from 'vitest';
import {
  distanciaDasLeituras,
  historicoSemPessoa,
  montarCaixa,
  piorTrimestre,
  type LancamentoCaixa,
  type MesCaixa,
} from '../src/financeiro/caixa';

/**
 * Caixa: números pequenos e redondos, para a conta ser conferível à mão.
 * Abertura 1.000; janeiro entra 500 e sai 300; fevereiro entra 400 e sai 900.
 */
const entrada = (data: string, valor: number): LancamentoCaixa => ({
  data, situacao: 'movimento', debito: 0, credito: valor,
});
const saida = (data: string, valor: number): LancamentoCaixa => ({
  data, situacao: 'movimento', debito: valor, credito: 0,
});

const base: LancamentoCaixa[] = [
  entrada('2026-01-10', 500),
  saida('2026-01-20', 300),
  entrada('2026-02-05', 400),
  saida('2026-02-25', 900),
];

describe('movimento mês a mês', () => {
  it('agrupa por mês e acumula o saldo desde a abertura', () => {
    const c = montarCaixa(base, 1000);
    expect(c.meses).toEqual<MesCaixa[]>([
      { competencia: '2026-01-01', entradas: 500, saidas: 300, resultado: 200, saldo: 1200 },
      { competencia: '2026-02-01', entradas: 400, saidas: 900, resultado: -500, saldo: 700 },
    ]);
    expect(c.saldoAtual).toBe(700);
  });

  it('ordena os meses mesmo recebendo fora de ordem', () => {
    const c = montarCaixa([...base].reverse(), 1000);
    expect(c.meses.map((m) => m.competencia)).toEqual(['2026-01-01', '2026-02-01']);
    expect(c.saldoAtual).toBe(700);
  });

  it('soma em centavos, sem erro de ponto flutuante', () => {
    const c = montarCaixa([saida('2026-01-01', 0.1), saida('2026-01-02', 0.2)], 1);
    expect(c.saldoAtual).toBe(0.7);
  });
});

describe('o que ainda não saiu', () => {
  const comPendentes: LancamentoCaixa[] = [
    ...base,
    { data: '2026-02-20', situacao: 'cheque', debito: 150, credito: 0 },
    { data: '2026-02-28', situacao: 'compromisso', debito: 50, credito: 0 },
  ];

  it('não mexe no saldo, mas conta como comprometido', () => {
    const c = montarCaixa(comPendentes, 1000);
    expect(c.saldoAtual).toBe(700);
    expect(c.aPagar).toBe(200);
    expect(c.saldoLivre).toBe(500);
  });

  it('não entra no resultado do mês', () => {
    const c = montarCaixa(comPendentes, 1000);
    expect(c.meses[1].saidas).toBe(900);
  });
});

describe('folga', () => {
  it('conta quantos meses o saldo livre cobre, no ritmo médio de saídas', () => {
    // Saídas médias de 600 por mês; saldo livre de 500 cobre pouco menos de um mês.
    const c = montarCaixa(base, 1000);
    expect(c.saidaMensalMedia).toBe(600);
    expect(c.mesesDeFolga).toBeCloseTo(700 / 600, 5);
  });

  it('saldo negativo não cobre mês nenhum', () => {
    const c = montarCaixa([...base, saida('2026-02-26', 2000)], 1000);
    expect(c.saldoAtual).toBeLessThan(0);
    expect(c.mesesDeFolga).toBe(0);
  });

  it('sem saídas, não há ritmo para comparar', () => {
    const c = montarCaixa([entrada('2026-01-10', 100)], 0);
    expect(c.mesesDeFolga).toBeNull();
  });
});

describe('pior trimestre', () => {
  const meses = (resultados: number[]): MesCaixa[] =>
    resultados.map((r, i) => ({
      competencia: `2026-${String(i + 1).padStart(2, '0')}-01`,
      entradas: 0, saidas: 0, resultado: r, saldo: 0,
    }));

  it('acha a pior janela de três meses seguidos', () => {
    const p = piorTrimestre(meses([100, 50, -20, -300, -400, 80]));
    expect(p).toEqual({ de: '2026-03-01', ate: '2026-05-01', resultado: -720 });
  });

  it('não existe com menos de três meses', () => {
    expect(piorTrimestre(meses([10, 20]))).toBeNull();
  });
});

describe('distância entre as duas leituras', () => {
  it('diz quando o caixa está pior que a competência', () => {
    expect(distanciaDasLeituras(1000, 200)).toEqual({ diferenca: 800, sentido: 'caixa_pior' });
  });

  it('diz quando o caixa está melhor', () => {
    expect(distanciaDasLeituras(-500, 300)).toEqual({ diferenca: 800, sentido: 'caixa_melhor' });
  });

  it('trata diferença de centavos como igualdade', () => {
    expect(distanciaDasLeituras(1000, 1000.5).sentido).toBe('iguais');
  });
});

describe('histórico de folha', () => {
  it('tira o nome e mantém o tipo e a competência', () => {
    expect(
      historicoSemPessoa('DEB. C/C N/PAGTO REF. SALÁRIO CONF. FOLHA PAGTO MÊS 11/2026 - FULANO DE TAL'),
    ).toBe('Salário — 11/2026');
  });

  it('reconhece férias, décimo terceiro e adiantamento', () => {
    expect(historicoSemPessoa('FÉRIAS DE FUNCIONÁRIO NO MÊS 12/2026. - FULANA - PERÍODO...')).toBe('Férias — 12/2026');
    // O 13º não tem mês de competência, e "13/2026" não é um mês.
    expect(historicoSemPessoa('REF. 13O.SALARIO/2026 - 2A PARCELA - FULANO')).toBe('Décimo terceiro');
    expect(historicoSemPessoa('REF.ADIANTAMENTO DE SALARIO MÊS 12/2026. - FULANO')).toBe('Adiantamento de salário — 12/2026');
  });

  it('não guarda o nome de quem recebe pensão', () => {
    const limpo = historicoSemPessoa('REF. - PENSÃO ALIMENTICIA - BELTRANA DE TAL SOUSA');
    expect(limpo).toBe('Pensão alimentícia');
    expect(limpo).not.toMatch(/BELTRANA/i);
  });

  it('reconhece a folha mesmo com o rodapé da página no meio da frase', () => {
    const sujo = 'DEB. C/C N/PAGTO REF. SALÁRIO CONF. : p FOLHA PAGTO MÊS 09/2026 - RENAN CR DIEGO';
    expect(historicoSemPessoa(sujo)).toBe('Salário — 09/2026');
  });

  it('não inventa competência a partir de um número que não é mês', () => {
    expect(historicoSemPessoa('SALÁRIO CONF. FOLHA PAGTO MÊS 13/2026 - FULANO')).toBe('Salário');
  });

  it('deixa intacto o que não é folha', () => {
    const nota = 'REF. - SERV DE VIGILÂNCIA 11/2026 - NF.: 528 - ARSI SEGURANÇA PATRIMONIAL LTDA';
    expect(historicoSemPessoa(nota)).toBe(nota);
  });
});
