import { describe, expect, it } from 'vitest';
import { emojiDoFoodTruck } from '../src/servicos/food_truck_emoji.js';

describe('emoji do Food Truck pelo que vende', () => {
  it('escolhe o emoji pela palavra do ramo', () => {
    expect(emojiDoFoodTruck('Açaí e sorvete', 'doce')).toBe('🍧');
    expect(emojiDoFoodTruck('Pães artesanais', 'livre')).toBe('🥖');
    expect(emojiDoFoodTruck('Hambúrguer artesanal', 'salgado')).toBe('🍔');
    expect(emojiDoFoodTruck('Hot dog prensado', 'salgado')).toBe('🌭');
  });

  it('sem palavra conhecida, usa o emoji da categoria', () => {
    expect(emojiDoFoodTruck('Bijuterias e artesanato', 'livre')).toBe('🛍️');
    expect(emojiDoFoodTruck('Coisas variadas', 'salgado')).toBe('🥟');
    expect(emojiDoFoodTruck('Bolinhos', 'doce')).toBe('🍩');
  });

  it('não encontra palavra no meio de outra palavra', () => {
    expect(emojiDoFoodTruck('Pão de queijo mineiro', 'livre')).toBe('🥖');
    expect(emojiDoFoodTruck('Capacete e cadeiras', 'livre')).toBe('🛍️');
  });
});
