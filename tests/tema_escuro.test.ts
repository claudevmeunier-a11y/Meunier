import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gerarTemaEscuro } from '../scripts/gerar_tema_escuro.mjs';
import { lerTema } from '../src/site/tema';

describe('tema escuro', () => {
  it('app/tema-escuro.css está em dia com globals.css (rode npm run tema-escuro)', () => {
    expect(readFileSync('app/tema-escuro.css', 'utf8')).toBe(gerarTemaEscuro(readFileSync('app/globals.css', 'utf8')));
  });
  it('escurece cartões, clareia textos e mantém texto escuro sobre o dourado', () => {
    const css = gerarTemaEscuro('.a { background: #fff; color: #1c1c1c; } .b { background: #c9a040; color: #1c1c1c; }') as string;
    expect(css).toContain('background: #18211c');
    expect(css).toMatch(/\.b \{[^}]*color: #1c1c1c/);
  });
  it('valor desconhecido no cookie vale como claro', () => {
    expect(lerTema('escuro')).toBe('escuro');
    expect(lerTema('<x>')).toBe('claro');
    expect(lerTema(undefined)).toBe('claro');
  });
});
