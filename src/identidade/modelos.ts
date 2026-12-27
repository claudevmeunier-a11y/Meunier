import type pg from 'pg';

/** Modelos de papel criados em toda nova organização. A organização pode ajustá-los depois. */
export const MODELOS_PAPEL = [
  {
    codigo: 'administrador',
    nome: 'Administrador',
    permissoes: [
      'org.ver', 'org.configurar',
      'papeis.gerenciar', 'auditoria.ver', 'modulos.ver', 'exportacao.solicitar',
      'portal.acessar', 'comunicados.editar', 'comunicados.publicar',
      'cadastro.gerenciar', 'servicos.decidir', 'posse.verificar',
      'biblioteca.ver', 'biblioteca.enviar', 'biblioteca.publicar',
      'documentos_unidade.administrativo', 'documentos_unidade.obras', 'documentos_unidade.juridico',
      'contratos.ver', 'contratos.gerenciar', 'projetos.ver', 'ocorrencias.administrar', 'food_truck.gerenciar', 'gestao.mapa', 'food_truck.avaliar',
      'agenda.criar', 'agenda.ver', 'regulamentos.gerenciar',
      'veiculos.ver', 'veiculos.gerenciar', 'frota.ver', 'frota.gerenciar', 'estoque.ver', 'reservas.ver', 'reservas.gerenciar',
      'fiscal.ver', 'fiscal.registrar', 'caixa.ver', 'caixa.importar',
    ],
  },
  {
    codigo: 'obras',
    nome: 'Setor de Obras',
    permissoes: ['obras.processos', 'mudancas.obras', 'servicos.decidir', 'projetos.ver', 'projetos.enviar', 'projetos.pedir_exclusao'],
  },
  {
    codigo: 'candidato',
    nome: 'Inquilino',
    permissoes: ['mudanca.acompanhar'],
  },
  {
    codigo: 'administradora',
    nome: 'Administradora',
    permissoes: ['posse.verificar'],
  },
  {
    codigo: 'morador',
    nome: 'Morador',
    permissoes: ['portal.acessar', 'biblioteca.ver', 'reservas.ver', 'reservas.solicitar', 'food_truck.avaliar', 'obras.solicitar'],
  },
  {
    codigo: 'food_truck',
    nome: 'Fornecedor Food truck',
    // Só a própria área: visão geral, agendamento, histórico e cadastro do Food Truck.
    permissoes: ['food_truck.agendar'],
  },
  {
    codigo: 'juridico',
    nome: 'Setor jurídico',
    permissoes: ['documentos_unidade.juridico', 'unidades.ver', 'financeiro.ver', 'obras.juridico'],
  },
  {
    codigo: 'restaurante',
    nome: 'Restaurante',
    permissoes: ['agenda.criar', 'agenda.ver', 'restaurante.gerenciar'],
  },
  {
    codigo: 'diretoria',
    nome: 'Diretoria',
    // Perfil só de consulta: vê, não edita nem configura nada. Quem edita e configura é o Gestor do sistema.
    permissoes: [
      'agenda.ver', 'auditoria.ver', 'biblioteca.ver', 'conteudo.ver', 'contratos.ver',
      'documentos_unidade.administrativo', 'documentos_unidade.juridico', 'documentos_unidade.obras',
      'financeiro.ver', 'food_truck.documentos', 'gestao.mapa', 'modulos.ver', 'mudanca.acompanhar', 'org.ver',
      'portal.acessar', 'projetos.ver', 'unidades.ver', 'usuarios.ver', 'veiculos.ver', 'frota.ver', 'estoque.ver', 'reservas.ver',
      'fiscal.ver', 'caixa.ver',
    ],
  },
  {
    codigo: 'gestor_sistema',
    nome: 'Gestor do sistema',
    // Edita e configura tudo. Mantém fora o que a segregação de funções proíbe: financeiro.lancar e mudancas.obras.
    permissoes: [
      'agenda.criar', 'agenda.ver', 'agenda.escolher', 'sistema.configurar', 'regulamentos.gerenciar', 'auditoria.ver', 'biblioteca.enviar', 'biblioteca.publicar', 'biblioteca.ver', 'biblioteca.configurar_leitura',
      'cadastro.gerenciar', 'comunicados.editar', 'comunicados.publicar', 'conteudo.editar', 'conteudo.publicar', 'conteudo.ver',
      'contratos.gerenciar', 'contratos.ver', 'documentos_unidade.administrativo', 'documentos_unidade.juridico', 'documentos_unidade.obras',
      'exportacao.solicitar', 'financeiro.aprovar_fechamento', 'financeiro.ver', 'food_truck.agendar', 'food_truck.avaliar', 'food_truck.documentos', 'food_truck.gerenciar',
      'gestao.mapa',
      'modulos.ver', 'mudanca.acompanhar', 'ocorrencias.administrar', 'org.configurar', 'org.ver', 'papeis.gerenciar', 'portal.acessar', 'veiculos.ver', 'veiculos.gerenciar', 'frota.ver', 'frota.gerenciar', 'estoque.ver', 'reservas.ver', 'reservas.gerenciar',
      'posse.verificar', 'projetos.excluir', 'projetos.ver', 'servicos.decidir', 'unidades.dados', 'unidades.ver',
      'usuarios.gerenciar', 'usuarios.ver',
    ],
  },
  {
    codigo: 'gerente_administrativo',
    nome: 'Gerente administrativo',
    permissoes: ['org.ver', 'usuarios.ver', 'modulos.ver', 'financeiro.ver', 'financeiro.lancar'],
  },
  {
    codigo: 'tesouraria',
    nome: 'Tesouraria',
    // Quem lança a contabilidade e registra os documentos fiscais. Não encerra a competência.
    permissoes: [
      'org.ver', 'portal.acessar', 'financeiro.ver',
      'contabilidade.ver', 'contabilidade.lancar',
      'fiscal.ver', 'fiscal.registrar', 'caixa.ver', 'caixa.importar',
    ],
  },
  {
    codigo: 'tesouraria_fechamento',
    nome: 'Tesouraria — fechamento',
    // Quem encerra a competência. Por segregação de funções, não lança.
    permissoes: [
      'org.ver', 'portal.acessar', 'financeiro.ver',
      'contabilidade.ver', 'contabilidade.fechar', 'fiscal.ver', 'caixa.ver',
    ],
  },
] as const;

export async function aplicarModelosDePapeis(c: pg.PoolClient, organizacaoId: string): Promise<void> {
  for (const modelo of MODELOS_PAPEL) {
    const papelId = (
      await c.query(
        'INSERT INTO identidade.papeis (organizacao_id, codigo, nome) VALUES ($1, $2, $3) RETURNING id',
        [organizacaoId, modelo.codigo, modelo.nome],
      )
    ).rows[0].id;
    for (const permissao of modelo.permissoes) {
      await c.query(
        'INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao) VALUES ($1, $2, $3)',
        [organizacaoId, papelId, permissao],
      );
    }
  }
}
