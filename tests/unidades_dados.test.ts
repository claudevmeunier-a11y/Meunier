import { describe, expect, it } from 'vitest';
import { MODELOS_PAPEL } from '../src/identidade/modelos.js';

describe('dados da unidade só para configuração', () => {
  const perfil = (codigo: string) => [...(MODELOS_PAPEL.find((m) => m.codigo === codigo)?.permissoes ?? [])];

  it('administração registra moradores, mas não recebe a permissão de dados da unidade', () => {
    const permissoes = perfil('administrador');
    expect(permissoes).toContain('cadastro.gerenciar');
    expect(permissoes).not.toContain('unidades.dados');
  });

  it('diretoria recebe a permissão de dados da unidade', () => {
    expect(perfil('diretoria')).toContain('unidades.dados');
  });

  it('gestor do sistema tem a permissão de dados da unidade e não faz o dia a dia da administração', () => {
    const permissoes = perfil('gestor_sistema');
    expect(permissoes).toContain('unidades.dados');
    expect(permissoes).toContain('conteudo.editar');
    expect(permissoes).not.toContain('cadastro.gerenciar');
    expect(permissoes).not.toContain('servicos.decidir');
  });
});
