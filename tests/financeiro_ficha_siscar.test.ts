import { describe, expect, it } from 'vitest';
import { dataBr, lerVerbas, valorBr } from '../src/financeiro/ficha-siscar.js';

/**
 * Leitura da ficha mensal da administradora. O PDF em si é exercitado à mão
 * contra as fichas reais; aqui ficam as regras de texto, com valores inventados.
 */

/** Como o bloco sai da remontagem do PDF: nome à esquerda, valor à direita. */
const bloco = `
Condomínio:
Discriminação das Verbas
        TAXA ASSOCIATIVA                            500,00
        FUNDO DE RESERVA                             25,00
        INVESTIMENTO                                 50,00
        REFORMA DO PORTAO 3/10                       70,00

SOLICITAÇÃO DE 2ª VIA
`;

describe('valores e datas da ficha', () => {
  it('lê o valor no formato brasileiro', () => {
    expect(valorBr('1.234,56')).toBe(1234.56);
    expect(valorBr('70,00')).toBe(70);
  });

  it('recusa o que não é valor, em vez de devolver um número torto', () => {
    expect(valorBr('12/12')).toBeNull();
    expect(valorBr('1234')).toBeNull();
    expect(valorBr('R$ 70,00')).toBeNull();
    expect(valorBr('')).toBeNull();
  });

  it('converte a data para o formato do banco', () => {
    expect(dataBr('20/12/2026')).toBe('2026-12-20');
    expect(dataBr('venceu em 05/01/2027 hoje')).toBe('2027-01-05');
  });

  it('recusa data com mês impossível', () => {
    expect(dataBr('20/13/2026')).toBeNull();
    expect(dataBr('sem data')).toBeNull();
  });
});

describe('verbas da ficha', () => {
  it('lê as verbas do bloco, com nome e valor', () => {
    expect(lerVerbas(bloco)).toEqual([
      { nome: 'TAXA ASSOCIATIVA', valor: 500 },
      { nome: 'FUNDO DE RESERVA', valor: 25 },
      { nome: 'INVESTIMENTO', valor: 50 },
      { nome: 'REFORMA DO PORTAO 3/10', valor: 70 },
    ]);
  });

  it('a parcela no nome do aporte não vira valor', () => {
    // "3/10" tem barra e dígitos, e um leitor desatento o tomaria por número.
    const v = lerVerbas(bloco).find((x) => x.nome.startsWith('REFORMA'))!;
    expect(v.valor).toBe(70);
    expect(v.nome).toContain('3/10');
  });

  it('para no fim do bloco, sem recolher o resto da página', () => {
    const comRuido = `${bloco}\n        OUTRA COISA QUALQUER                       999,99\n`;
    expect(lerVerbas(comRuido)).toHaveLength(4);
  });

  it('sem o bloco, não inventa verba nenhuma', () => {
    expect(lerVerbas('uma página qualquer, sem discriminação')).toEqual([]);
  });

  it('o aporte é o que sobra das três verbas fixas', () => {
    // O nome muda a cada obra, então não dá para procurá-lo por nome.
    const fixas = /^(TAXA ASSOCIATIVA|FUNDO DE RESERVA|INVESTIMENTO)$/;
    const resto = lerVerbas(bloco).filter((v) => !fixas.test(v.nome));
    expect(resto).toHaveLength(1);
    expect(resto[0]!.valor).toBe(70);
  });
});
