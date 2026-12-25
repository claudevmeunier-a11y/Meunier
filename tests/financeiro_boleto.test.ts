import { describe, expect, it } from 'vitest';
import { medirAdesao, receitasParaBoleto, valoresDoBoleto, type BoletoCompetencia, type ReceitasDaCompetencia } from '../src/financeiro/boleto.js';

/**
 * Adesão derivada do boleto. Os números de outubro de 2026 são reais e foram
 * conferidos à mão: é o caso que provou que o método funciona, e por isso ele
 * fica guardado como teste.
 */

const outubro: BoletoCompetencia = {
  competencia: '2026-10',
  taxa: 766.44,
  fundoReserva: 38.32,
  investimento: 82.62,
  aporte: 105.0,
  descontoPontualidade: 88.73,
};

const recebidoEmOutubro: ReceitasDaCompetencia = {
  taxa: 469827.72,
  fundoReserva: 23490.16,
  investimento: 50646.06,
  aporte: 64365.0,
  desconto: 51552.13,
};

describe('adesão derivada do boleto', () => {
  it('as quatro verbas do boleto de outubro concordam nas mesmas 613 unidades', () => {
    const a = medirAdesao(outubro, recebidoEmOutubro, 655)!;
    expect(a.pagantes).toBe(613);
    expect(a.verbasUsadas).toBe(4);
    // Concordância ao centavo: é isso que sustenta o método.
    expect(a.divergencia).toBeLessThan(0.01);
  });

  it('o desconto concedido diz quantas foram pontuais', () => {
    const a = medirAdesao(outubro, recebidoEmOutubro, 655)!;
    expect(a.pontuais).toBe(581);
    expect(a.pontualidade).toBeCloseTo(94.8, 1);
  });

  it('as que não pagaram saem das cadastradas menos as pagantes', () => {
    const a = medirAdesao(outubro, recebidoEmOutubro, 655)!;
    expect(a.inadimplentes).toBe(42);
    expect(a.inadimplencia).toBeCloseTo(6.4, 1);
  });

  it('uma verba que destoa não arrasta o resultado', () => {
    // A taxa vem errada no demonstrativo; as outras três continuam concordando.
    const a = medirAdesao(outubro, { ...recebidoEmOutubro, taxa: 999999 }, 655)!;
    expect(a.pagantes).toBe(613);
    // Mas a discordância fica registrada, para quem lê não confiar no número.
    expect(a.divergencia).toBeGreaterThan(100);
  });

  it('verba que não existe na competência fica fora da conta', () => {
    // Sem aporte, três verbas decidem; dividir por zero não diria nada.
    const semAporte = { ...outubro, aporte: 0 };
    const a = medirAdesao(semAporte, { ...recebidoEmOutubro, aporte: 0 }, 655)!;
    expect(a.verbasUsadas).toBe(3);
    expect(a.pagantes).toBe(613);
  });

  it('sem nenhuma verba divisível, não conclui nada', () => {
    // Zero pagantes seria lido como "ninguém pagou", que é outra coisa.
    const vazio = { ...outubro, taxa: 0, fundoReserva: 0, investimento: 0, aporte: 0 };
    expect(medirAdesao(vazio, recebidoEmOutubro, 655)).toBeNull();
  });

  it('sem desconto na competência, a pontualidade fica em aberto', () => {
    const a = medirAdesao({ ...outubro, descontoPontualidade: 0 }, recebidoEmOutubro, 655)!;
    expect(a.pontuais).toBeNull();
    expect(a.pontualidade).toBeNull();
    // O resto continua valendo.
    expect(a.pagantes).toBe(613);
  });

  it('mais pagantes que cadastradas não vira inadimplência negativa', () => {
    // Atrasados de outros meses entrando na conta do mês.
    const a = medirAdesao(outubro, { ...recebidoEmOutubro, fundoReserva: 38.32 * 700 }, 700)!;
    expect(a.inadimplentes).toBeGreaterThanOrEqual(0);
  });
});

describe('valores do boleto', () => {
  it('o boleto cheio soma as quatro verbas', () => {
    expect(valoresDoBoleto(outubro).cheio).toBeCloseTo(992.38, 2);
  });

  it('com o desconto, é o que paga quem é pontual', () => {
    expect(valoresDoBoleto(outubro).comDesconto).toBeCloseTo(903.65, 2);
  });

  it('taxa e investimento, que é o que paga a operação', () => {
    expect(valoresDoBoleto(outubro).operacaoCheio).toBeCloseTo(849.06, 2);
  });

  it('o desconto cabe a taxa, fundo e investimento, não ao aporte', () => {
    // 88,73 sobre 887,38 é 10%: a parcela de taxa e investimento fica em 764,15.
    expect(valoresDoBoleto(outubro).operacaoComDesconto).toBeCloseTo(764.15, 1);
  });
});

describe('verbas lidas do demonstrativo', () => {
  it('pega os valores brutos, com o desconto em positivo', () => {
    const r = receitasParaBoleto([
      { nome: 'Taxa associativa do mês', valor: 469827.72 },
      { nome: 'Taxas em atraso recebidas', valor: 37651.74 },
      { nome: 'Contribuição ao Fundo de Reserva', valor: 23490.16 },
      { nome: 'Fundo de investimento', valor: 50646.06 },
      { nome: 'Aporte', valor: 64365.0 },
      { nome: 'Desconto de pontualidade', valor: -51552.13 },
      { nome: 'Juros recebidos', valor: 104.36 },
    ]);
    // As taxas em atraso são de competências passadas e ficam de fora.
    expect(r.taxa).toBe(469827.72);
    expect(r.desconto).toBe(51552.13);
    expect(r.aporte).toBe(64365.0);
  });

  it('o que vem do demonstrativo de outubro dá as 613 unidades', () => {
    const r = receitasParaBoleto([
      { nome: 'Taxa associativa do mês', valor: 469827.72 },
      { nome: 'Contribuição ao Fundo de Reserva', valor: 23490.16 },
      { nome: 'Fundo de investimento', valor: 50646.06 },
      { nome: 'Aporte', valor: 64365.0 },
      { nome: 'Desconto de pontualidade', valor: -51552.13 },
    ]);
    expect(medirAdesao(outubro, r, 655)!.pagantes).toBe(613);
  });
});
