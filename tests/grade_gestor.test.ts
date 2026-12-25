import { describe, expect, it } from 'vitest';
import { ordenarMenu } from '../src/site/admin/ordenar-menu.js';

/**
 * A grade do gestor usa a mesma ordenação do menu lateral dos outros perfis,
 * para quem usa os dois não ter de aprender duas disposições. O que a grade
 * acrescenta é tirar o atalho para a própria tela.
 */

const modulos = [
  { id: 'visao_geral', rotulo: 'Início', href: '/admin/painel', icone: 'grafico' },
  { id: 'unidades', rotulo: 'Unidades', href: '/admin/unidades', icone: 'predio' },
  { id: 'agenda', rotulo: 'Agenda', href: '/admin/agenda', icone: 'calendario' },
  { id: 'ocorrencias', rotulo: 'Ocorrências', href: '/admin/ocorrencias', icone: 'doc' },
];

/** A regra da grade: fora o Início, que é a própria tela, em ordem alfabética. */
const daGrade = (itens: typeof modulos) => ordenarMenu(itens.filter((i) => i.href !== '/admin/painel'));

describe('grade do gestor', () => {
  it('não mostra atalho para a própria tela', () => {
    expect(daGrade(modulos).some((i) => i.href === '/admin/painel')).toBe(false);
  });

  it('fica em ordem alfabética, ignorando acento', () => {
    expect(daGrade(modulos).map((i) => i.rotulo)).toEqual(['Agenda', 'Ocorrências', 'Unidades']);
  });

  it('mantém todos os outros módulos', () => {
    expect(daGrade(modulos)).toHaveLength(modulos.length - 1);
  });

  it('sem módulo nenhum, não quebra', () => {
    expect(daGrade([])).toEqual([]);
  });
});
