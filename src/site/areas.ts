/**
 * Áreas logadas exibidas no menu lateral. Cada item aparece só se a conta tiver a permissão indicada.
 * Esta lista é apenas de interface: cada tela continua conferindo a permissão no servidor.
 */
export type AreaLogada = {
  href: string;
  titulo: string;
  grupo: 'Portal' | 'Administração';
  /** Sem permissão = visível para qualquer conta logada. */
  permissao?: string;
};

export const AREAS_LOGADAS: readonly AreaLogada[] = [
  { href: '/portal', titulo: 'Portal do morador', grupo: 'Portal' },
  { href: '/portal/saida', titulo: 'Pedido de saída', grupo: 'Portal' },
  { href: '/portal/food-truck', titulo: 'Food trucks', grupo: 'Portal', permissao: 'food_truck.agendar' },
  { href: '/admin/usuarios', titulo: 'Perfis e acessos', grupo: 'Administração', permissao: 'usuarios.ver' },
  { href: '/admin/conteudo', titulo: 'Conteúdo do site', grupo: 'Administração', permissao: 'conteudo.ver' },
  { href: '/admin/comunicados', titulo: 'Comunicados', grupo: 'Administração', permissao: 'comunicados.editar' },
  { href: '/admin/biblioteca', titulo: 'Biblioteca', grupo: 'Administração', permissao: 'biblioteca.ver' },
  { href: '/admin/servicos', titulo: 'Serviços online', grupo: 'Administração', permissao: 'servicos.decidir' },
  { href: '/admin/posse', titulo: 'Documentação de posse', grupo: 'Administração', permissao: 'posse.verificar' },
  { href: '/admin/mfa', titulo: 'Segurança (MFA)', grupo: 'Administração', permissao: 'usuarios.gerenciar' },
];

/** Itens do menu lateral para um conjunto de permissões efetivas. */
export function itensDoMenu(permissoes: ReadonlySet<string>): AreaLogada[] {
  return AREAS_LOGADAS.filter((a) => !a.permissao || permissoes.has(a.permissao));
}
