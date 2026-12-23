import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('Sair é o último item do menu lateral em todos os perfis e não fica na conta do cabeçalho', () => {
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  expect(layout.match(/action=\{sairAcao\}/g)).toHaveLength(1);
  const saida = layout.indexOf('action={sairAcao}');
  expect(saida).toBeGreaterThan(layout.indexOf('visiveis.map('));
  expect(layout.slice(saida)).toMatch(/^[^\n]*Sair<\/span><\/button><\/form><\/li>\s*<\/ul>/);
  expect(layout).not.toContain('menuFornecedor && <li>');
});
