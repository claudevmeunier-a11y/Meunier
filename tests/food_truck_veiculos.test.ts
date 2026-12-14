import { describe, expect, it } from 'vitest';
import { marcaEModeloDoValor, valorVeiculo } from '../app/portal/food-truck/veiculos.js';

describe('lista de veículos do Food Truck', () => {
  it('converte a escolha da lista em marca e modelo', () => {
    expect(marcaEModeloDoValor(valorVeiculo('Ford', 'Transit'))).toEqual({ marca: 'Ford', modelo: 'Transit' });
  });

  it('não aceita valor fora da lista (vai para o campo "outro")', () => {
    expect(marcaEModeloDoValor('outro')).toBeNull();
    expect(marcaEModeloDoValor('Ford|Inventado')).toBeNull();
    expect(marcaEModeloDoValor('Marca|Modelo')).toBeNull();
  });
});
