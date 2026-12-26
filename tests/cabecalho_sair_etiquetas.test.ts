import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const estrutura = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
const css = readFileSync('app/globals.css', 'utf8');
const radar = readFileSync('src/site/radar.css', 'utf8');

describe('"Sair" abaixo da foto do perfil', () => {
  /** Decisão do dono em 26/12/2026: nas telas sem menu lateral, o "Sair" sai do cabeçalho. */
  it('nas telas sem menu lateral, o "Sair" fica dentro do menu da conta', () => {
    expect(estrutura).toContain('admin-saida-conta');
    expect(estrutura).toMatch(/admin-conta-menu[\s\S]{0,400}naConta && <form action=\{sairAcao\}/);
  });

  it('não sobrou botão de sair solto no cabeçalho', () => {
    expect(estrutura).not.toContain('admin-saida-topo');
    expect(css).not.toContain('.admin-saida-topo');
  });

  it('a foto do perfil abre o menu quando há "Sair" ou "Meu perfil" para mostrar', () => {
    expect(estrutura).toContain('(perfilHref || naConta) ? <details className="admin-conta"');
    // Sem nada para mostrar, continua sendo só a foto, sem menu.
    expect(estrutura).toContain('admin-conta-fixa');
  });

  it('o "Sair" é o último item do menu da conta', () => {
    const menu = estrutura.slice(estrutura.indexOf('<div className="admin-conta-menu">'));
    expect(menu.indexOf('perfilRotulo')).toBeLessThan(menu.indexOf('sairAcao'));
  });

  it('o menu lateral continua com o seu próprio "Sair" por último, onde ele existe', () => {
    expect(estrutura).toContain('admin-saida-form');
    expect(estrutura).toContain('{!naConta && <li>');
  });

  /** No portal do fornecedor, "Meu perfil" e "Sair" saem da lateral e vão para a foto. */
  it('o portal do fornecedor segue a mesma regra', () => {
    expect(estrutura).toContain('const naConta = semLateral || menuFornecedor;');
    const portal = readFileSync('src/site/layout-portal.tsx', 'utf8');
    expect(portal).toContain('perfilHref="/portal/food-truck/ficha"');
    expect(portal).not.toContain("rotulo: 'Meu perfil', href: '/portal/food-truck/ficha'");
  });

  it('o botão dentro do menu tem estilo próprio, não herda o de fora', () => {
    expect(css).toContain('.admin-conta-menu .admin-saida-botao');
  });

  /**
   * O navegador não esconde este menu sozinho quando o `<details>` está fechado, porque ele é
   * posicionado em absoluto. Sem esta regra o menu fica sempre aberto sobre a tela.
   */
  it('o menu some quando a foto não foi clicada', () => {
    expect(css).toContain('.admin-conta:not([open]) .admin-conta-menu { display: none; }');
  });

  /** Regra 19: todo perfil chega em "Meu perfil". Sem menu lateral, o caminho é este menu. */
  it('sem menu lateral, "Meu perfil" fica no menu da conta', () => {
    const layout = readFileSync('src/site/admin/layout-admin.tsx', 'utf8');
    // Vale para qualquer tela deste layout, inclusive a do próprio Meu perfil: decidir pelo
    // caminho deixou o administrador sem o botão nas telas /admin.
    expect(layout).toContain('perfilHref="/meu-perfil"');
    expect(layout).toMatch(/<EstruturaAdmin semLateral /);
  });
});

describe('texto centrado dentro das etiquetas', () => {
  /**
   * Uma etiqueta esticada pelo irmão mais alto da linha deixa o texto colado no topo: era o que
   * acontecia com "Unidades" e "Regime" ao lado do seletor de período, mais alto que elas.
   */
  const pastilhas: Array<[string, string]> = [
    ['src/site/radar.css', '.rf-etiqueta'],
    ['app/globals.css', '.painel-selo'],
    ['app/globals.css', '.ft-situacao'],
    ['app/globals.css', '.ft-vaga-situacao'],
    ['app/globals.css', '.dv-nao-vigente'],
    ['app/globals.css', '.unidade-atalho-selo'],
  ];

  for (const [arq, classe] of pastilhas) {
    it(`${classe} centra o próprio texto`, () => {
      const fonte = arq === 'src/site/radar.css' ? radar : css;
      // A regra base começa a linha; regras mais específicas (ex.: `.painel-tabela .ft-situacao`)
      // não valem para este teste.
      const i = fonte.indexOf(`\n${classe} {`);
      expect(i, `regra base de ${classe} não encontrada em ${arq}`).toBeGreaterThan(-1);
      const regra = fonte.slice(i, fonte.indexOf('}', i));
      expect(regra, classe).toContain('align-items: center');
      expect(regra, classe).toContain('justify-content: center');
      expect(regra, classe).toContain('inline-flex');
    });
  }
});
