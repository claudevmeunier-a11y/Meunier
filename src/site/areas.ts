/**
 * Áreas logadas exibidas no menu lateral. Cada item aparece só se a conta tiver a permissão indicada.
 * Esta lista é apenas de interface: cada tela continua conferindo a permissão no servidor.
 */
export type AreaLogada = {
  href: string;
  titulo: string;
  grupo: 'Portal' | 'Administração';
  icone: ChaveIcone;
  /** Sem permissão = visível para qualquer conta logada. */
  permissao?: string;
};

export type ChaveIcone = 'casa' | 'pessoa' | 'tenis' | 'saida' | 'food_truck' | 'pacote' | 'megafone' | 'livro' | 'site' | 'pessoas' | 'escudo' | 'doc' | 'cadeado' | 'ajustes' | 'caixa' | 'calendario' | 'predio' | 'grafico' | 'relogio' | 'moeda' | 'confirmar' | 'estrela';

export const AREAS_LOGADAS: readonly AreaLogada[] = [
  { href: '/portal', titulo: 'Comunicados', grupo: 'Portal', icone: 'megafone' },
  { href: '/portal/unidade', titulo: 'Minha unidade', grupo: 'Portal', icone: 'predio', permissao: 'portal.acessar' },
  { href: '/portal/eventos', titulo: 'Agenda', grupo: 'Portal', icone: 'calendario', permissao: 'agenda.ver' },
  { href: '/portal/saida', titulo: 'Aviso de saída', grupo: 'Portal', icone: 'saida', permissao: 'portal.acessar' },
  { href: '/portal/obras', titulo: 'Minha obra', grupo: 'Portal', icone: 'escudo', permissao: 'obras.solicitar' },
  { href: '/portal/encomendas', titulo: 'Encomendas', grupo: 'Portal', icone: 'caixa', permissao: 'portal.acessar' },
  { href: '/portal/reservas', titulo: 'Reservas', grupo: 'Portal', icone: 'calendario', permissao: 'reservas.solicitar' },
  { href: '/portal/restaurante', titulo: 'Restaurante', grupo: 'Portal', icone: 'calendario', permissao: 'restaurante.gerenciar' },
  { href: '/portal/food-truck', titulo: 'Food trucks', grupo: 'Portal', icone: 'pacote', permissao: 'food_truck.agendar' },
  { href: '/admin/cadastros', titulo: 'Cadastros', grupo: 'Administração', icone: 'predio', permissao: 'cadastro.gerenciar' },
  { href: '/admin/usuarios', titulo: 'Perfis e acessos', grupo: 'Administração', icone: 'pessoas', permissao: 'usuarios.ver' },
  { href: '/admin/configuracoes/conteudo', titulo: 'Conteúdo do site', grupo: 'Administração', icone: 'site', permissao: 'conteudo.ver' },
  { href: '/admin/comunicados', titulo: 'Comunicados', grupo: 'Administração', icone: 'megafone', permissao: 'comunicados.editar' },
  { href: '/admin/veiculos', titulo: 'Controle de frota', grupo: 'Administração', icone: 'caixa', permissao: 'veiculos.ver' },
  { href: '/admin/veiculos', titulo: 'Controle de veículos', grupo: 'Administração', icone: 'caixa', permissao: 'veiculos.ver' },
  { href: '/admin/financeiro', titulo: 'Financeiro', grupo: 'Administração', icone: 'moeda', permissao: 'financeiro.ver' },
  { href: '/admin/estoque', titulo: 'Estoque', grupo: 'Administração', icone: 'pacote', permissao: 'estoque.ver' },
  { href: '/admin/projetos', titulo: 'Projetos', grupo: 'Administração', icone: 'doc', permissao: 'projetos.ver' },
  { href: '/admin/contratos', titulo: 'Contratos', grupo: 'Administração', icone: 'doc', permissao: 'contratos.ver' },
  { href: '/admin/biblioteca', titulo: 'Biblioteca', grupo: 'Administração', icone: 'livro', permissao: 'biblioteca.enviar' },
  { href: '/admin/servicos', titulo: 'Serviços online', grupo: 'Administração', icone: 'doc', permissao: 'servicos.decidir' },
  { href: '/admin/posse', titulo: 'Verificação de posse', grupo: 'Administração', icone: 'escudo', permissao: 'posse.verificar' },
  { href: '/admin/configuracoes', titulo: 'Configurações', grupo: 'Administração', icone: 'ajustes', permissao: 'usuarios.gerenciar' },
];

/** Itens do menu lateral para um conjunto de permissões efetivas. */
export function itensDoMenu(permissoes: ReadonlySet<string>): AreaLogada[] {
  // Quem gerencia cadastros usa "Cadastros" (ficha de qualquer unidade) no lugar de "Minha unidade".
  const gerencia = permissoes.has('cadastro.gerenciar');
  const visiveis = AREAS_LOGADAS.filter((a) => (!a.permissao || permissoes.has(a.permissao)) && !(gerencia && a.href === '/portal/unidade'));
  // Aviso de saída é ferramenta do morador: some do menu de quem tem acesso à administração
  // (lá, saídas e mudanças ficam no painel, em "Movimentação de unidades").
  const administracao = visiveis.some((a) => a.grupo === 'Administração');
  return administracao ? visiveis.filter((a) => a.href !== '/portal/saida') : visiveis;
}
