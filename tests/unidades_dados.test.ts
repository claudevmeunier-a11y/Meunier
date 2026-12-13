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
    expect(perfil('gestor_sistema')).toContain('unidades.dados');
    expect(perfil('diretoria')).not.toContain('unidades.dados');
  });

  it('gestor do sistema edita e configura tudo; diretoria só consulta', () => {
    const gestor = perfil('gestor_sistema');
    expect(gestor).toContain('unidades.dados');
    expect(gestor).toContain('conteudo.editar');
    expect(gestor).toContain('cadastro.gerenciar');
    const diretoria = perfil('diretoria');
    for (const editar of ['unidades.dados', 'cadastro.gerenciar', 'conteudo.editar', 'food_truck.gerenciar', 'usuarios.gerenciar', 'org.configurar']) {
      expect(diretoria).not.toContain(editar);
    }
  });
});
