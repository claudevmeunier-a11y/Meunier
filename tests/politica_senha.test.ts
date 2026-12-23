import { describe, expect, it } from 'vitest';
import { senhaValida, validarSenhaNova } from '../src/identidade/politica_senha.js';
import { gerarSenhaTemporaria } from '../src/identidade/senha_temporaria.js';

describe('regra única de senha', () => {
  it('exige no mínimo 6 caracteres, com ao menos uma letra e um número', () => {
    expect(senhaValida('abc123')).toBe(true);
    expect(senhaValida('Ção2024')).toBe(true);
    expect(senhaValida('ab12')).toBe(false);
    expect(senhaValida('123456')).toBe(false);
    expect(senhaValida('abcdef')).toBe(false);
    expect(() => validarSenhaNova('abcdefgh')).toThrow('letras e números');
  });
  it('senha temporária sempre cumpre a regra', () => {
    for (let i = 0; i < 200; i++) expect(senhaValida(gerarSenhaTemporaria())).toBe(true);
  });
});
