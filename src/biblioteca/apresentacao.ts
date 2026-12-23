import { PASTAS_BIBLIOTECA, type CategoriaBiblioteca } from './servico';
import type { ChaveIcone } from '../site/areas';

/** Nome e ícone de cada tipo de documento mostrado ao morador. */
export const APRESENTACAO_CATEGORIA: Record<CategoriaBiblioteca, { rotulo: string; descricao: string; icone: ChaveIcone; interna?: boolean }> = {
  documentos_institucionais: { rotulo: 'Documentos institucionais', descricao: 'Estatuto, atas e documentos oficiais da associação', icone: 'escudo' },
  regulamentos_areas_comuns: { rotulo: 'Regulamentos de áreas comuns', descricao: 'Regras de uso das áreas comuns', icone: 'predio' },
  leis: { rotulo: 'Leis', descricao: 'Leis aplicáveis', icone: 'livro' },
  decretos: { rotulo: 'Decretos', descricao: 'Decretos aplicáveis', icone: 'doc' },
  informacoes_uteis: { rotulo: 'Informações úteis', descricao: 'Mapa e outras informações de apoio ao morador', icone: 'site' },
  projetos_associacao: { rotulo: 'Projetos da associação', descricao: 'Projetos e obras da associação', icone: 'grafico' },
  comunicacao_interna: { rotulo: 'Comunicação interna', descricao: 'Somente para funcionários', icone: 'megafone', interna: true },
  guias: { rotulo: 'Guias', descricao: 'Somente para funcionários', icone: 'livro', interna: true },
  comunicados: { rotulo: 'Comunicados', descricao: 'Comunicados gerais', icone: 'megafone' },
  estatuto_regulamentos: { rotulo: 'Estatuto e regulamentos', descricao: 'Estatuto social e regulamentos gerais', icone: 'escudo' },
  regulamento_interno: { rotulo: 'Regulamento interno', descricao: 'Regras de convivência da associação', icone: 'livro' },
  atas: { rotulo: 'Atas', descricao: 'Atas de assembleias e reuniões', icone: 'megafone' },
  decretos_leis: { rotulo: 'Decretos e leis', descricao: 'Leis e decretos aplicáveis', icone: 'doc' },
  assembleias: { rotulo: 'Assembleias', descricao: 'Documentos das assembleias', icone: 'pessoas' },
  transparencia: { rotulo: 'Transparência', descricao: 'Prestação de contas e índices', icone: 'grafico' },
  formularios: { rotulo: 'Formulários', descricao: 'Modelos para preencher', icone: 'doc' },
  obras_engenharia: { rotulo: 'Obras e engenharia', descricao: 'Projetos e cronogramas de obra', icone: 'predio' },
  meio_ambiente: { rotulo: 'Meio ambiente', descricao: 'Ações e normas ambientais', icone: 'site' },
  manuais_orientacoes: { rotulo: 'Manuais e orientações', descricao: 'Guias de uso', icone: 'livro' },
  notas_fiscais: { rotulo: 'Notas fiscais', descricao: 'Notas fiscais e comprovantes', icone: 'caixa' },
  contratos: { rotulo: 'Contratos', descricao: 'Contratos firmados pela associação', icone: 'escudo' },
  memoria: { rotulo: 'Memória Golden Park', descricao: 'História da associação', icone: 'calendario' },
};

/** Ordem em que os tipos aparecem na tela. */
export const ORDEM_CATEGORIAS: CategoriaBiblioteca[] = [...PASTAS_BIBLIOTECA];
