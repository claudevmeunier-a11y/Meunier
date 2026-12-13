import { describe, expect, it } from 'vitest';
import { MODELOS_PAPEL } from '../src/identidade/modelos.js';

describe('administração do Food Truck', () => {
  const perfil = (codigo: string) => [...(MODELOS_PAPEL.find((m) => m.codigo === codigo)?.permissoes ?? [])];

  it('administrador e diretoria podem gerenciar fichas e visitas', () => {
    expect(perfil('administrador')).toContain('food_truck.gerenciar');
    expect(perfil('gestor_sistema')).toContain('food_truck.gerenciar');
    expect(perfil('diretoria')).not.toContain('food_truck.gerenciar');
  });

  it('o perfil Food truck (terceirizado) não gerencia a administração nem vê documentos de outros', () => {
    const permissoes = perfil('food_truck');
    expect(permissoes).toEqual(['food_truck.agendar', 'agenda.ver']);
    expect(permissoes).not.toContain('food_truck.gerenciar');
    expect(permissoes).not.toContain('food_truck.documentos');
    expect(permissoes).not.toContain('portal.acessar');
  });
});
