import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

/**
 * O bloco do portal (`.portal-bloco`) tem uma regra de largura cheia, escrita quando as telas do
 * portal ocupavam a página inteira. Hoje todas ficam dentro do menu lateral, e sem uma trava o
 * bloco se estica pela viewport e passa por cima do menu — foi o que apareceu no iPad deitado.
 */
describe('largura dos blocos do portal dentro do menu lateral', () => {
  const css = readFileSync('app/globals.css', 'utf8');

  it('a regra de largura cheia é desligada dentro da coluna de conteúdo', () => {
    expect(css).toContain('.admin-conteudo .portal-bloco { width: auto; position: static; left: auto; transform: none; }');
    expect(css).toContain('.admin-conteudo .portal-tela { max-width: none; }');
  });

  it('a trava fica no mesmo media query da regra que ela desliga', () => {
    const i = css.indexOf('.portal-bloco { width: min(1200px, 94vw)');
    const j = css.indexOf('.admin-conteudo .portal-bloco { width: auto');
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
    // nenhum `}` de fechamento do media query entre as duas
    expect(css.slice(i, j)).not.toMatch(/\n}/);
  });

  /** A trava antiga dependia de uma classe que nenhum componente escreve mais. */
  it('a trava não depende de uma classe que ninguém aplica', () => {
    const usada = execSync(
      "grep -rl 'com-menu-lateral' src app --include=*.tsx --include=*.ts 2>/dev/null || true",
      { encoding: 'utf8' }).trim();
    if (usada === '') {
      expect(css, 'com-menu-lateral não é aplicada por ninguém: não pode ser a única trava')
        .toContain('.admin-conteudo .portal-bloco');
    }
  });

  it('todas as telas do portal ficam dentro do menu lateral', () => {
    expect(readFileSync('app/portal/layout.tsx', 'utf8')).toContain('LayoutConta');
    expect(readFileSync('src/site/layout-portal.tsx', 'utf8')).toContain('EstruturaAdmin');
  });
});
