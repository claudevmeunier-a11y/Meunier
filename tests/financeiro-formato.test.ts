import { describe, expect, it } from 'vitest';
import { pct } from '../src/financeiro/formato.js';

describe('pct', () => {
  it('escreve a casa decimal com vírgula, não com ponto', () => {
    // "102.8%" em português se lê como separador de milhar.
    expect(pct(102.8)).toBe('102,8%');
    expect(pct(97.25)).toBe('97,3%');
  });

  it('arredonda para inteiro quando pedido', () => {
    expect(pct(97.4, 0)).toBe('97%');
  });

  it('trata ausência como zero, para a tela não quebrar', () => {
    expect(pct(null)).toBe('0,0%');
    expect(pct(undefined, 0)).toBe('0%');
  });

  it('mantém a vírgula também no milhar', () => {
    expect(pct(1234.5)).toBe('1.234,5%');
  });
});
