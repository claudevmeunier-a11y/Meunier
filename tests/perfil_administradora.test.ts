import { describe, expect, it } from 'vitest';
import { MODELOS_PAPEL } from '../src/identidade/modelos.js';

describe('perfil da administradora', () => {
  const perfil = MODELOS_PAPEL.find((m) => m.codigo === 'administradora');

  it('existe como modelo de papel', () => {
    expect(perfil).toBeDefined();
    expect(perfil?.nome).toBe('Administradora');
  });

  it('tem somente a permissão de verificar a posse', () => {
    expect([...(perfil?.permissoes ?? [])]).toEqual(['posse.verificar']);
  });

  it('não recebe permissões de decisão da administração nem do Setor de Obras', () => {
    const permissoes = [...(perfil?.permissoes ?? [])];
    expect(permissoes).not.toContain('servicos.decidir');
    expect(permissoes).not.toContain('mudancas.obras');
    expect(permissoes).not.toContain('cadastro.gerenciar');
  });
});

describe('perfil do candidato a morador', () => {
  const perfil = MODELOS_PAPEL.find((m) => m.codigo === 'candidato');

  it('tem somente a permissão de acompanhar o próprio pedido', () => {
    expect([...(perfil?.permissoes ?? [])]).toEqual(['mudanca.acompanhar']);
  });

  it('não recebe acesso à unidade nem à decisão', () => {
    const permissoes = [...(perfil?.permissoes ?? [])];
    expect(permissoes).not.toContain('portal.acessar');
    expect(permissoes).not.toContain('cadastro.gerenciar');
    expect(permissoes).not.toContain('servicos.decidir');
  });
});
