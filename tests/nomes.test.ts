import { describe, expect, it } from 'vitest';
import { nomeDeBoasVindas } from '../src/identidade/nomes.js';

describe('nome de boas-vindas', () => {
  it('usa primeiro e último nome', () => {
    expect(nomeDeBoasVindas('Maria Silva Souza')).toBe('Maria Souza');
    expect(nomeDeBoasVindas('  João   Pereira ')).toBe('João Pereira');
  });
  it('um nome só, vazio ou nulo', () => {
    expect(nomeDeBoasVindas('Ana')).toBe('Ana');
    expect(nomeDeBoasVindas('')).toBe('');
    expect(nomeDeBoasVindas(null)).toBe('');
  });
});
