import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
it('agrupa os horários na leitura e na edição sem remover as respostas longas', () => {
  const ficha = readFileSync(new URL('../app/portal/food-truck/ficha/page.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../app/portal/food-truck/componentes.tsx', import.meta.url), 'utf8');
  expect(ficha).toContain("['Início do atendimento', horario.inicio, 'curto']");
  expect(ficha).toContain("['Término do atendimento', horario.fim, 'curto']");
  expect(ficha).toContain("['Cardápio', ficha.cardapioUrl || '—']");
  expect(form).toMatch(/className="ft-horario-par"[\s\S]*?name="inicio"[\s\S]*?name="fim"/);
});

it('mantém o seletor de tema imediatamente antes do nome do fornecedor', () => {
  const layout = readFileSync(new URL('../src/site/admin/estrutura-admin.tsx', import.meta.url), 'utf8');
  expect(layout).not.toContain('className="admin-tema-lateral"');
  expect(layout).toContain('{menuFornecedor && <BotaoTema className="botao-tema admin-tema admin-tema-fornecedor" />}');
  expect(layout).toMatch(/admin-tema-fornecedor[\s\S]{0,400}admin-conta-nome/);
});

it('não exibe especialidade ou entrega residencial na ficha do fornecedor', () => {
  const ficha = readFileSync(new URL('../app/portal/food-truck/ficha/page.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../app/portal/food-truck/componentes.tsx', import.meta.url), 'utf8');
  expect(ficha).not.toContain("['Especialidade'");
  expect(ficha).not.toContain("['Faz entrega nas residências'");
  expect(form).not.toContain('name="especialidade"');
  expect(form).not.toContain('name="fazEntrega"');
});

it('simplifica a ficha, mantém as respostas alinhadas e oferece seleção múltipla e PDF', () => {
  const ler = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const ficha = ler('app/portal/food-truck/ficha/page.tsx');
  const form = ler('app/portal/food-truck/componentes.tsx');
  const dropdown = ler('app/portal/food-truck/tipos-comida-dropdown.tsx');
  const css = ler('app/padrao-portal.css');
  for (const rotulo of ['O que vende', 'Aceita encomendas antecipadas', 'Observação sobre encomendas']) {
    expect(ficha).not.toContain(rotulo);
    expect(form).not.toContain(rotulo);
  }
  expect(form).toContain('<TiposComidaDropdown');
  // O mesmo componente serve aos dois campos: tipo principal (até 2) e tipos de comida (livre).
  expect(dropdown).toContain("name = 'tiposAlimento'");
  expect(dropdown).toContain('type="checkbox" name={name}');
  expect(form).toContain('name="tiposPrincipais"');
  expect(form).toContain('maximo={2}');
  expect(dropdown).toContain('<details');
  expect(css).toContain('grid-template-columns: var(--ft-ficha-rotulo) minmax(0, 1fr)');
  expect(ler('app/portal/food-truck/campo-arquivo.tsx')).toContain('accept="application/pdf,.pdf"');
});


it('Administração edita o e-mail diretamente na ficha; entrega residencial não aparece nos formulários ou Agenda', () => {
  const ficha = readFileSync(new URL('../app/admin/food-truck/fornecedores/[usuarioId]/page.tsx', import.meta.url), 'utf8');
  expect(ficha).toContain('action={salvarEmailFornecedorAcao}');
  expect(ficha).toContain('Editar e-mail');
  expect(ficha).not.toContain('name="fazEntrega"');
  expect(ficha).not.toContain('Faz entrega nas residências');
  for (const path of ['app/portal/agenda/evento/page.tsx', 'src/site/agenda-mes.tsx', 'app/admin/agenda/page.tsx']) {
    expect(readFileSync(new URL('../' + path, import.meta.url), 'utf8')).not.toContain('ft.fazEntrega');
  }
});
