import { describe, expect, it } from 'vitest';
import { PARENTESCOS, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

describe('parentesco da ficha: lista fixa', () => {
  it('aceita uma opção da lista', () => {
    const dados = validarItemFicha('dependente', { nome: 'Pessoa Teste', parentesco: 'filho' });
    expect(dados.parentesco).toBe('filho');
  });

  it('recusa texto livre fora da lista', () => {
    expect(() => validarItemFicha('dependente', { nome: 'Pessoa Teste', parentesco: 'afilhado' })).toThrow(ErroValidacao);
  });

  it('aceita vazio (campo opcional)', () => {
    const dados = validarItemFicha('dependente', { nome: 'Pessoa Teste', parentesco: '' });
    expect(dados.parentesco).toBeUndefined();
  });

  it('a lista contém a opção "outro"', () => {
    expect(PARENTESCOS).toContain('outro');
  });
});
