import { describe, expect, it } from 'vitest';
import { ordenarMenu } from '../src/site/admin/ordenar-menu';

describe('menu lateral em ordem alfabética', () => {
  it('ordena por rótulo (pt-BR, ignorando acentos) e mantém a tela inicial no topo', () => {
    const itens = [
      { rotulo: 'Reservas', href: '/r' }, { rotulo: 'Início', href: '/i' }, { rotulo: 'Agenda', href: '/a' },
      { rotulo: 'Ocorrências', href: '/o' }, { rotulo: 'Cadastros', href: '/c' }, { rotulo: 'Árvore', href: '/v' },
    ];
    expect(ordenarMenu(itens, '/i').map((x) => x.rotulo)).toEqual(['Início', 'Agenda', 'Árvore', 'Cadastros', 'Ocorrências', 'Reservas']);
    expect(ordenarMenu(itens).map((x) => x.rotulo)[0]).toBe('Agenda');
  });
});
