import { describe, expect, it } from 'vitest';
import { validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

describe('ficha: cadastro de morador da unidade (dados sintéticos)', () => {
  it('aceita morador com telefone, datas e responsável', () => {
    const d = validarItemFicha('morador', {
      nome: 'Pessoa Teste', telefone: '(00) 00000-0000', parentesco: 'Filho',
      entrada: '2024-03-01', saida: '2025-01-10', responsavel: 'nao',
    });
    expect(d).toEqual({
      nome: 'Pessoa Teste', telefone: '(00) 00000-0000', parentesco: 'Filho',
      entrada: '2024-03-01', saida: '2025-01-10', responsavel: 'nao',
    });
  });

  it('descarta campos que não pertencem a morador', () => {
    const d = validarItemFicha('morador', { nome: 'Pessoa Teste', placa: 'ABC1234' });
    expect(d).toEqual({ nome: 'Pessoa Teste' });
  });

  it('exige nome', () => {
    expect(() => validarItemFicha('morador', { telefone: '1' })).toThrow(ErroValidacao);
  });

  it('rejeita data inválida e saída antes da entrada', () => {
    expect(() => validarItemFicha('morador', { nome: 'X', entrada: '2024-13-40' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', entrada: '2024-05-01', saida: '2024-04-01' })).toThrow(ErroValidacao);
  });

  it('rejeita responsável fora de sim/não', () => {
    expect(() => validarItemFicha('morador', { nome: 'X', responsavel: 'talvez' })).toThrow(ErroValidacao);
  });
});
