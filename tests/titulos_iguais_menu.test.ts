import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const casos: [string, string][] = [
  ['app/admin/agenda/page.tsx', 'Agenda'],
  ['app/admin/biblioteca/page.tsx', 'Biblioteca'],
  ['app/admin/financeiro/page.tsx', 'Financeiro'],
  ['app/admin/estoque/page.tsx', 'Controle de estoque'],
  ['app/admin/usuarios/page.tsx', 'Perfis e acessos'],
  ['app/admin/reservas/page.tsx', 'Reservas'],
  ['app/admin/projetos/page.tsx', 'Setor de Obras'],
  ['app/admin/projetos/cadastro/page.tsx', 'Projetos'],
  ['app/admin/projetos/agenda/page.tsx', 'Agenda de vistorias'],
  ['app/admin/posse/page.tsx', 'Verificação de posse'],
  ['app/portal/financeiro/page.tsx', 'Prestação de contas'],
  ['app/portal/food-truck/agendar/page.tsx', 'Agendamento'],
  ['app/portal/food-truck/page.tsx', 'Controle'],
  ['app/portal/food-truck/ficha/page.tsx', 'Meu perfil'],
];

it.each(casos)('%s: título da aba igual ao botão do menu (%s)', (arquivo, rotulo) => {
  expect(readFileSync(arquivo, 'utf8')).toContain(`title: '${rotulo} ·`);
});
