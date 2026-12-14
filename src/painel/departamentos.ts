import type { ChaveIcone } from '../site/areas';

/**
 * Configuração central dos ambientes internos (layout administrativo compartilhado).
 * Só entram no menu as telas que já existem; cada uma continua conferindo a permissão no servidor.
 * Itens sem tela pronta (Moradores, Manutenção, Financeiro, Relatórios) não aparecem até serem implementados.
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
      { id: 'visao_geral', rotulo: 'Visão geral', href: '/admin/painel', icone: 'grafico', permissoes: ['servicos.decidir', 'agenda.ver'] },
      { id: 'agenda', rotulo: 'Agenda', href: '/portal/eventos', icone: 'calendario', permissoes: ['agenda.ver'] },
      { id: 'solicitacoes', rotulo: 'Solicitações', href: '/admin/solicitacoes', icone: 'doc', permissoes: ['servicos.decidir'] },
      { id: 'unidades', rotulo: 'Unidades', href: '/admin/unidades', icone: 'predio', permissoes: ['cadastro.gerenciar', 'unidades.dados'] },
      { id: 'comunicados', rotulo: 'Comunicados', href: '/admin/comunicados', icone: 'megafone', permissoes: ['comunicados.editar'] },
      { id: 'reservas', rotulo: 'Reservas', href: '/admin/reservas', icone: 'calendario', permissoes: ['reservas.gerenciar'] },
      { id: 'food_trucks', rotulo: 'Food Trucks', href: '/admin/food-truck', icone: 'pacote', permissoes: ['food_truck.gerenciar', 'food_truck.documentos'] },
      { id: 'obras', rotulo: 'Obras', href: '/admin/projetos', icone: 'escudo', permissoes: ['projetos.ver'] },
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
export function navegacaoPermitida(dep: DepartamentoConfig, permissoes: ReadonlySet<string>): ItemNavegacao[] {
  return dep.navegacao.filter((i) => i.permissoes.some((p) => permissoes.has(p)));
}
