import { describe, expect, it } from 'vitest';
import { MODELOS_PAPEL } from '../src/identidade/modelos.js';

describe('perfil do setor jurídico', () => {
  const perfil = MODELOS_PAPEL.find((m) => m.codigo === 'juridico');

  it('existe com o nome certo', () => {
    expect(perfil?.nome).toBe('Setor jurídico');
  });

  it('acessa documentos jurídicos, unidades e financeiro (cobrança), sem decidir serviços', () => {
    expect([...(perfil?.permissoes ?? [])]).toEqual(['documentos_unidade.juridico', 'unidades.ver', 'financeiro.ver', 'obras.juridico']);
    expect(perfil?.permissoes).not.toContain('servicos.decidir');
    expect(perfil?.permissoes).not.toContain('cadastro.gerenciar');
  });
});

describe('perfil do restaurante', () => {
  const perfil = MODELOS_PAPEL.find((m) => m.codigo === 'restaurante');

  it('existe com o nome certo; cria e vê eventos na agenda', () => {
    expect(perfil?.nome).toBe('Restaurante');
    expect([...(perfil?.permissoes ?? [])]).toEqual(['agenda.criar', 'agenda.ver', 'restaurante.gerenciar']);
  });
});
