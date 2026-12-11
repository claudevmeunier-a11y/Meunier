import { describe, expect, it } from 'vitest';
import { MENU } from '../src/site/menu.js';
import { CONTEUDO } from '../src/site/conteudo.js';

describe('site público do Golden Park', () => {
  it('menu contém os itens exigidos pela spec, na ordem', () => {
    expect(MENU.map((m) => m.rotulo)).toEqual([
      'Nossa estrutura', 'Serviços', 'Serviços online', 'Localização', 'Contato', 'Acesso ao portal',
    ]);
  });

  it('não publica Conheça o Golden, eventos internos nem biblioteca pública', () => {
    const textos = MENU.map((m) => `${m.rotulo} ${m.href}`.toLowerCase()).join(' ');
    expect(textos).not.toContain('conheça');
    expect(textos).not.toContain('conheca');
    expect(textos).not.toContain('evento');
    expect(textos).not.toContain('biblioteca');
  });

  it('nome oficial confirmado pelo proprietário', () => {
    expect(CONTEUDO.nomeOficial).toBe('Golden Park Ecolazer Residence');
  });

  it('aviso de conteúdo provisório removido após confirmação do contato oficial', () => {
    expect(CONTEUDO.provisorio).toBe(false);
  });

  it('telefone e e-mail oficiais estão preenchidos', () => {
    expect(CONTEUDO.contato.telefone).toBe('(17) 3512-0112');
    expect(CONTEUDO.contato.email).toBe('adm@goldenpark.eco.br');
  });
});
