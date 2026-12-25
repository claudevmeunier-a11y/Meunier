import type { ChaveIcone } from '../site/areas';

/**
 * Configuração central dos ambientes internos (layout administrativo compartilhado).
 * Só entram no menu as telas que já existem; cada uma continua conferindo a permissão no servidor.
 * Itens sem tela pronta (Moradores, Manutenção, Relatórios) não aparecem até serem implementados.
 */
export interface ItemNavegacao {
  id: string;
  rotulo: string;
  href: string;
  icone: ChaveIcone;
  /** Basta uma das permissões. */
  permissoes: string[];
}

export interface IndicadorConfig {
  id: 'novas' | 'em_analise' | 'prazo_vencido' | 'concluidas_hoje';
  rotulo: string;
}

export interface DepartamentoConfig {
  id: string;
  nome: string;
  navegacao: ItemNavegacao[];
  indicadores: IndicadorConfig[];
  filaHabilitada: boolean;
  agendaHabilitada: boolean;
}

export const DEPARTAMENTOS: Record<string, DepartamentoConfig> = {
  administracao: {
    id: 'administracao',
    nome: 'Administração',
    navegacao: [
      { id: 'visao_geral', rotulo: 'Início', href: '/admin/painel', icone: 'grafico', permissoes: ['servicos.decidir', 'ocorrencias.administrar', 'agenda.ver'] },
      { id: 'ocorrencias', rotulo: 'Ocorrências', href: '/admin/ocorrencias', icone: 'doc', permissoes: ['servicos.decidir', 'ocorrencias.administrar'] },
      { id: 'agenda', rotulo: 'Agenda', href: '/admin/agenda', icone: 'calendario', permissoes: ['agenda.ver'] },
      { id: 'unidades', rotulo: 'Unidades', href: '/admin/unidades', icone: 'predio', permissoes: ['cadastro.gerenciar', 'unidades.dados'] },
      { id: 'comunicados', rotulo: 'Comunicados', href: '/admin/comunicados', icone: 'megafone', permissoes: ['comunicados.editar'] },
      { id: 'reservas', rotulo: 'Reservas', href: '/admin/reservas', icone: 'calendario', permissoes: ['reservas.gerenciar'] },
      { id: 'food_trucks', rotulo: 'Food Truck', href: '/admin/food-truck', icone: 'food_truck', permissoes: ['food_truck.gerenciar', 'food_truck.documentos'] },
      // Mesma tela de Regras de uso do fornecedor, para a Administração conferir o que foi publicado.
      { id: 'food_truck_regras', rotulo: 'Regras de uso', href: '/admin/food-truck/regras', icone: 'livro', permissoes: ['food_truck.gerenciar'] },
      // Mapa de gestão: tela da Diretoria, com a associação inteira e o estado de cada módulo.
      // Permissão própria: quem administra opera um módulo por vez, quem dirige vê o conjunto.
      { id: 'mapa_gestao', rotulo: 'Mapa de gestão', href: '/diretoria/mapa', icone: 'grafico', permissoes: ['gestao.mapa'] },
      { id: 'obras', rotulo: 'Setor de Obras', href: '/admin/projetos', icone: 'escudo', permissoes: ['projetos.ver'] },
      { id: 'financeiro', rotulo: 'Financeiro', href: '/admin/financeiro', icone: 'moeda', permissoes: ['financeiro.ver'] },
      { id: 'contabilidade', rotulo: 'Tesouraria', href: '/admin/contabilidade', icone: 'grafico', permissoes: ['contabilidade.ver'] },
      { id: 'tesouraria', rotulo: 'Radar financeiro', href: '/admin/tesouraria', icone: 'moeda', permissoes: ['contabilidade.ver', 'caixa.ver'] },
      { id: 'notas_fiscais', rotulo: 'Notas fiscais', href: '/admin/notas-fiscais', icone: 'doc', permissoes: ['fiscal.ver'] },
      { id: 'perfis', rotulo: 'Perfis e acessos', href: '/admin/usuarios', icone: 'pessoas', permissoes: ['usuarios.ver'] },
      { id: 'contratos', rotulo: 'Contratos', href: '/admin/contratos', icone: 'doc', permissoes: ['contratos.ver'] },
      { id: 'biblioteca', rotulo: 'Biblioteca', href: '/admin/biblioteca', icone: 'livro', permissoes: ['biblioteca.enviar'] },
      { id: 'posse', rotulo: 'Verificação de posse', href: '/admin/posse', icone: 'escudo', permissoes: ['posse.verificar'] },
      { id: 'veiculos', rotulo: 'Controle de frota', href: '/admin/veiculos', icone: 'caixa', permissoes: ['veiculos.ver'] },
      { id: 'estoque', rotulo: 'Controle de estoque', href: '/admin/estoque', icone: 'pacote', permissoes: ['estoque.ver'] },
      { id: 'configuracoes', rotulo: 'Configurações', href: '/admin/configuracoes', icone: 'ajustes', permissoes: ['usuarios.gerenciar', 'cadastro.gerenciar', 'conteudo.ver'] },
    ],
    indicadores: [
      { id: 'novas', rotulo: 'Novas solicitações' },
      { id: 'em_analise', rotulo: 'Em análise' },
      { id: 'prazo_vencido', rotulo: 'Prazo vencido' },
      { id: 'concluidas_hoje', rotulo: 'Concluídas hoje' },
    ],
    filaHabilitada: true,
    agendaHabilitada: true,
  },
};

/** Itens visíveis para as permissões efetivas da conta. */
/**
 * Menu do Administrativo liberado por enquanto (decisão da diretoria em 18/12/2026): só estes itens aparecem
 * para as contas da administração. O Gestor do sistema continua com o menu completo. As demais telas seguem
 * existindo e protegidas por permissão; para liberar de novo, inclua o id aqui.
 */
// O Início (/admin/painel) fica como primeira aba da Central do Food, não no menu lateral (decisão de 19/12/2026).
export const MENU_ADMINISTRATIVO_LIBERADO: readonly string[] = ['agenda', 'food_trucks', 'food_truck_regras', 'mapa_gestao'];

export function navegacaoPermitida(dep: DepartamentoConfig, permissoes: ReadonlySet<string>): ItemNavegacao[] {
  return dep.navegacao.filter((i) => i.permissoes.some((p) => permissoes.has(p)));
}


/**
 * Caminhos que rodam sem o menu lateral.
 *
 * O Administrativo inteiro: a navegação dele é o painel da tela inicial, onde cada setor é um
 * bloco com os seus números. Um menu lateral ao lado disso só repetiria o mesmo caminho e tiraria
 * espaço da tela. "Sair" fica no cabeçalho, como já acontece no Gestor do sistema.
 *
 * O portal do fornecedor de Food Truck (`/portal/food-truck`) e o portal do morador mantêm o seu
 * menu lateral: não são tocados por isto.
 */
export const TELAS_SEM_MENU_LATERAL = ['/admin'] as const;

export function semMenuLateral(caminho: string): boolean {
  return TELAS_SEM_MENU_LATERAL.some((t) => caminho === t || caminho.startsWith(`${t}/`));
}
