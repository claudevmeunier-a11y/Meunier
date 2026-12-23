import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('o cabeçalho das telas logadas não mostra caixa de busca (retirada por enquanto)', () => {
  const layout = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
  expect(layout).not.toContain('<BuscaGlobal');
  expect(layout).not.toMatch(/busca \?\?/);
  expect(layout).toContain('className="admin-topo-espaco"');
});
