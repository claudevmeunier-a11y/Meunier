import { describe, expect, it } from 'vitest';
import { medirAdesao, receitasParaBoleto, somarAdesoes, valoresDoBoleto, type Adesao, type BoletoCompetencia, type ReceitasDaCompetencia } from '../src/financeiro/boleto.js';

/**
 * Adesão derivada do boleto, com valores inventados que reproduzem a forma do
 * caso real: 613 unidades pagaram de 655, e 581 delas levaram o desconto.
 */

const outubro: BoletoCompetencia = {
  competencia: '2026-10',
  taxa: 500.0,
  fundoReserva: 25.0,
  investimento: 50.0,
  aporte: 70.0,
  descontoPontualidade: 57.5, // 10% de taxa + reserva + investimento
};

/** 613 unidades pagantes; 581 delas no prazo. */
const recebidoEmOutubro: ReceitasDaCompetencia = {
  taxa: 500.0 * 613,
  fundoReserva: 25.0 * 613,
  investimento: 50.0 * 613,
  aporte: 70.0 * 613,
  desconto: 57.5 * 581,
};

describe('adesão derivada do boleto', () => {
  it('as quatro verbas concordam nas mesmas 613 unidades', () => {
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
    expect(valoresDoBoleto(outubro).cheio).toBeCloseTo(645, 2);
  });

  it('com o desconto, é o que paga quem é pontual', () => {
    expect(valoresDoBoleto(outubro).comDesconto).toBeCloseTo(587.5, 2);
  });

  it('taxa e investimento, que é o que paga a operação', () => {
    expect(valoresDoBoleto(outubro).operacaoCheio).toBeCloseTo(550, 2);
  });

  it('o desconto cabe a taxa, fundo e investimento, não ao aporte', () => {
    // O desconto é 10% de 575, não do boleto inteiro: a parcela de taxa e
    // investimento fica em 495, e não nos 580,50 que 10% de 645 daria.
    expect(valoresDoBoleto(outubro).operacaoComDesconto).toBeCloseTo(495, 2);
  });
});

describe('verbas lidas do demonstrativo', () => {
  it('pega os valores brutos, com o desconto em positivo', () => {
    const r = receitasParaBoleto([
      { nome: 'Taxa associativa do mês', valor: 306500.0 },
      { nome: 'Taxas em atraso recebidas', valor: 9000.0 },
      { nome: 'Contribuição ao Fundo de Reserva', valor: 15325.0 },
      { nome: 'Fundo de investimento', valor: 30650.0 },
      { nome: 'Aporte', valor: 42910.0 },
      { nome: 'Desconto de pontualidade', valor: -33407.5 },
      { nome: 'Juros recebidos', valor: 104.36 },
    ]);
    // As taxas em atraso são de competências passadas e ficam de fora.
    expect(r.taxa).toBe(306500.0);
    expect(r.desconto).toBe(33407.5);
    expect(r.aporte).toBe(42910.0);
  });

  it('o que vem do demonstrativo dá as 613 unidades', () => {
    const r = receitasParaBoleto([
      { nome: 'Taxa associativa do mês', valor: 500.0 * 613 },
      { nome: 'Contribuição ao Fundo de Reserva', valor: 25.0 * 613 },
      { nome: 'Fundo de investimento', valor: 50.0 * 613 },
      { nome: 'Aporte', valor: 70.0 * 613 },
      { nome: 'Desconto de pontualidade', valor: -57.5 * 581 },
    ]);
    expect(medirAdesao(outubro, r, 655)!.pagantes).toBe(613);
  });
});

describe('adesão do período', () => {
  /** Um mês com `inadimplentes` boletos em aberto, de 655. */
  const mes = (competencia: string, inadimplentes: number): Adesao => ({
    competencia,
    pagantes: 655 - inadimplentes,
    pontuais: null,
    inadimplentes,
    inadimplencia: (inadimplentes / 655) * 100,
    pontualidade: null,
    divergencia: 0,
    verbasUsadas: 4,
  });

  it('soma os boletos em aberto e divide pelos emitidos no período', () => {
    // 40 + 60 em aberto, de 655 × 2 emitidos: 100 ÷ 1310 é 7,6%.
    const r = somarAdesoes([mes('2026-01', 40), mes('2026-02', 60)], 655)!;
    expect(r.inadimplentes).toBe(100);
    expect(r.inadimplencia).toBeCloseTo(7.6, 1);
  });

  it('os pagantes do período são a média mensal, não a soma', () => {
    // Somar daria 1210 pagantes de 655 unidades, que não quer dizer nada.
    const r = somarAdesoes([mes('2026-01', 40), mes('2026-02', 60)], 655)!;
    expect(r.pagantes).toBe(605);
  });

  it('com um mês só, devolve o próprio mês', () => {
    const r = somarAdesoes([mes('2026-01', 42)], 655)!;
    expect(r.inadimplentes).toBe(42);
    expect(r.inadimplencia).toBeCloseTo(6.4, 1);
  });

  it('sem competência nenhuma, não inventa um zero', () => {
    // Zero de inadimplência seria lido como "ninguém deve".
    expect(somarAdesoes([], 655)).toBeNull();
  });

  it('não divide por zero quando não há unidades cadastradas', () => {
    expect(somarAdesoes([mes('2026-01', 0)], 0)!.inadimplencia).toBe(0);
  });
});
