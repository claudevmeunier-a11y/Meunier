import { PARAMETROS_PADRAO } from '../src/servicos/food_truck_parametros.js';
import { describe, expect, it } from 'vitest';
import { mesesDeBloqueio, somarMeses } from '../src/servicos/food_truck_faltas.js';

describe('faltas do Food Truck', () => {
  it('escada de bloqueio: 1 mês, depois 3, depois 6 (e repete 6)', () => {
    expect([0, 1, 2, 3].map((n) => mesesDeBloqueio(n, PARAMETROS_PADRAO))).toEqual([1, 3, 6, 6]);
  });

  it('soma meses à data da falta', () => {
    expect(somarMeses('2026-12-20', 1)).toBe('2027-01-20');
    expect(somarMeses('2026-11-15', 3)).toBe('2027-02-15');
  });
});
