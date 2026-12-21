import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
it('agrupa os horários na leitura e na edição sem remover as respostas longas', () => {
  const ficha = readFileSync(new URL('../app/portal/food-truck/ficha/page.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../app/portal/food-truck/componentes.tsx', import.meta.url), 'utf8');
  expect(ficha).toContain("['Início do atendimento', horario.inicio, 'curto']");
  expect(ficha).toContain("['Término do atendimento', horario.fim, 'curto']");
  expect(ficha).toContain("['O que vende', ficha.descricao]");
  expect(form).toMatch(/className="ft-horario-par"[\s\S]*?name="inicio"[\s\S]*?name="fim"/);
});

it('mantém o seletor de tema imediatamente antes do nome do fornecedor', () => {
  const layout = readFileSync(new URL('../src/site/admin/estrutura-admin.tsx', import.meta.url), 'utf8');
  expect(layout).not.toContain('className="admin-tema-lateral"');
  expect(layout).toContain('className="botao-tema admin-tema admin-tema-fornecedor" /><span className="admin-conta-nome"');
});

it('não exibe especialidade ou entrega residencial na ficha do fornecedor', () => {
  const ficha = readFileSync(new URL('../app/portal/food-truck/ficha/page.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../app/portal/food-truck/componentes.tsx', import.meta.url), 'utf8');
  expect(ficha).not.toContain("['Especialidade'");
  expect(ficha).not.toContain("['Faz entrega nas residências'");
  expect(form).not.toContain('name="especialidade"');
  expect(form).not.toContain('name="fazEntrega"');
});
