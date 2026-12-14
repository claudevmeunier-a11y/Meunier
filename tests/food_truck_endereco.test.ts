import { describe, it, expect } from 'vitest';
import { montarEndereco, partesEndereco } from '../src/servicos/food_truck_ficha.js';

describe('endereço do Food Truck em partes', () => {
  it('monta e separa rua, número, bairro e cidade', () => {
    const texto = montarEndereco({ rua: 'Rua das Flores', numero: '120', bairro: 'Centro', cidade: 'Mirassol' });
    expect(partesEndereco(texto)).toEqual({ rua: 'Rua das Flores', numero: '120', bairro: 'Centro', cidade: 'Mirassol' });
  });

  it('cadastro antigo (texto livre) fica todo em rua', () => {
    expect(partesEndereco('Av. Brasil, 500 - Centro, Mirassol')).toEqual({ rua: 'Av. Brasil, 500 - Centro, Mirassol', numero: '', bairro: '', cidade: '' });
  });
});
