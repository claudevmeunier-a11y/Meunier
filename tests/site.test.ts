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

  it('conteúdo provisório está sinalizado enquanto não houver texto oficial', () => {
    expect(CONTEUDO.provisorio).toBe(true);
  });

  it('campos de contato sem dado oficial estão marcados como a confirmar', () => {
    expect(CONTEUDO.contato.telefone).toMatch(/a confirmar/);
    expect(CONTEUDO.contato.email).toMatch(/a confirmar/);
  });
});
