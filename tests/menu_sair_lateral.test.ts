import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('Sair é o último item do menu lateral', () => {
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  const saida = layout.indexOf('action={sairAcao}');
  expect(saida).toBeGreaterThan(layout.indexOf('visiveis.map('));
  expect(layout.slice(saida)).toMatch(/^[^\n]*Sair<\/span><\/button><\/form><\/li>\}?\s*<\/ul>/);
  expect(layout).not.toContain('menuFornecedor && <li>');
});

/**
 * Regra 17, como ficou em 26/12/2026: sem menu lateral, o "Sair" é o último item do menu que abre
 * ao clicar na foto do perfil. Antes ele ficava solto no cabeçalho, ao lado da foto.
 */
it('sem barra lateral, Sair fica no menu da foto do perfil — e só aí há um segundo', () => {
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  expect(layout.match(/action=\{sairAcao\}/g)).toHaveLength(2);
  expect(layout).not.toContain('admin-saida-topo');
  const daConta = layout.indexOf('admin-saida-conta');
  expect(daConta).toBeGreaterThan(layout.indexOf('admin-conta-menu'));
  // O segundo só é renderizado quando não há lateral.
  expect(layout.slice(daConta - 160, daConta)).toContain('naConta &&');
});

it('Sair fica no rodapé do menu lateral e a Agenda mostra horário sem segundos', () => {
  const css = readFileSync('app/padrao-portal.css', 'utf8');
  // A regra olha o "Sair", não o último item: onde ele não está na lateral (portal do fornecedor),
  // o último item do menu é de navegação e não pode ir para o rodapé.
  expect(css).toContain('.admin-lateral .admin-menu > li:has(.admin-saida) { margin-top: auto;');
  expect(css).not.toContain('.admin-lateral .admin-menu > li:last-child { margin-top: auto;');
  const agenda = readFileSync('app/admin/agenda/page.tsx', 'utf8');
  expect(agenda).toContain("const hm = (h: string | null | undefined) => (h ?? '').slice(0, 5);");
});
