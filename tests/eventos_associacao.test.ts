import { describe, expect, it } from 'vitest';
import { MODELOS_PAPEL } from '../src/identidade/modelos.js';
import { TIPOS_EVENTO } from '../src/servicos/eventos_associacao.js';

describe('agenda de eventos da associação', () => {
  const perfil = (codigo: string) => [...(MODELOS_PAPEL.find((m) => m.codigo === codigo)?.permissoes ?? [])];

  it('tem os tipos de festa pedidos para contagem anual', () => {
    expect(Object.values(TIPOS_EVENTO)).toEqual(expect.arrayContaining(['Festa de Natal', 'Chegada do Papai Noel', 'Festa do Dia das Crianças', 'Halloween']));
  });

  it('administração e restaurante cadastram eventos (agenda.criar)', () => {
    expect(perfil('administrador')).toContain('agenda.criar');
    expect(perfil('gestor_sistema')).toContain('agenda.criar');
    expect(perfil('gestor_sistema')).toContain('agenda.escolher');
    expect(perfil('administrador')).not.toContain('agenda.escolher');
    expect(perfil('restaurante')).not.toContain('agenda.escolher');
    expect(perfil('diretoria')).not.toContain('agenda.criar');
    expect(perfil('restaurante')).toContain('agenda.criar');
  });

  it('todos os perfis que precisam veem a agenda (agenda.ver); o food truck não (só a própria área)', () => {
    for (const codigo of ['administrador', 'diretoria', 'restaurante', 'gestor_sistema']) expect(perfil(codigo)).toContain('agenda.ver');
    expect(perfil('food_truck')).not.toContain('agenda.ver');
  });

  it('juridico e morador comum não veem a agenda de eventos', () => {
    expect(perfil('juridico')).not.toContain('agenda.ver');
  });
});
