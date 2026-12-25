import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('Sair é o último item do menu lateral e não fica na conta do cabeçalho', () => {
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  const saida = layout.indexOf('action={sairAcao}');
  expect(saida).toBeGreaterThan(layout.indexOf('visiveis.map('));
  expect(layout.slice(saida)).toMatch(/^[^\n]*Sair<\/span><\/button><\/form><\/li>\s*<\/ul>/);
  expect(layout).not.toContain('menuFornecedor && <li>');
  // Sair nunca vai para o menu da conta, que é o que a regra 17 proíbe.
  const conta = layout.indexOf('admin-conta-menu');
  if (conta >= 0) expect(layout.slice(conta)).not.toContain('sairAcao');
});

it('sem barra lateral, Sair vai para o cabeçalho — e só aí há um segundo', () => {
  // O Gestor do sistema navega pela grade e não tem lateral: sem este Sair no
  // cabeçalho, ele ficaria sem como sair. Os dois são os únicos que existem.
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  expect(layout.match(/action=\{sairAcao\}/g)).toHaveLength(2);
  const doTopo = layout.indexOf('admin-saida-topo');
  expect(doTopo).toBeGreaterThan(0);
  // O segundo só é renderizado quando não há lateral.
  expect(layout.slice(doTopo - 120, doTopo)).toContain('semLateral &&');
});

it('Sair fica no rodapé do menu lateral e a Agenda mostra horário sem segundos', () => {
  const css = readFileSync('app/padrao-portal.css', 'utf8');
  expect(css).toContain('.admin-lateral .admin-menu > li:last-child { margin-top: auto;');
  const agenda = readFileSync('app/admin/agenda/page.tsx', 'utf8');
  expect(agenda).toContain("const hm = (h: string | null | undefined) => (h ?? '').slice(0, 5);");
});
