import { describe, expect, it } from 'vitest';
import { formatarTelefone } from '../src/site/telefone';

describe('formatação de telefone', () => {
  it('celular com DDD fica "17 9 96022503"', () => {
    expect(formatarTelefone('17996022503')).toBe('17 9 96022503');
    expect(formatarTelefone('(17) 99602-2503')).toBe('17 9 96022503');
  });
  it('fixo fica "17 32221234"; parcial não quebra', () => {
    expect(formatarTelefone('1732221234')).toBe('17 32221234');
    expect(formatarTelefone('17')).toBe('17');
    expect(formatarTelefone('179')).toBe('17 9');
  });
});
