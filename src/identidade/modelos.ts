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
      'contratos.ver', 'contratos.gerenciar', 'projetos.ver', 'ocorrencias.administrar', 'food_truck.gerenciar',
      'ordens_servico.ver', 'ordens_servico.gerenciar',
      'agenda.criar', 'agenda.ver', 'regulamentos.gerenciar',
      'veiculos.ver', 'veiculos.gerenciar', 'estoque.ver', 'reservas.ver', 'reservas.gerenciar',
    ],
  },
  {
    codigo: 'obras',
    nome: 'Setor de Obras',
    permissoes: ['mudancas.obras', 'servicos.decidir', 'projetos.ver', 'projetos.enviar', 'projetos.pedir_exclusao'],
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
    permissoes: ['portal.acessar', 'biblioteca.ver', 'reservas.ver', 'reservas.solicitar'],
  },
  {
    codigo: 'food_truck',
    nome: 'Food truck',
    permissoes: ['food_truck.agendar', 'agenda.ver'],
  },
  {
    codigo: 'juridico',
    nome: 'Setor jurídico',
    permissoes: ['documentos_unidade.juridico', 'unidades.ver', 'financeiro.ver'],
  },
  {
    codigo: 'restaurante',
    nome: 'Restaurante',
    permissoes: ['agenda.criar', 'agenda.ver', 'restaurante.gerenciar'],
  },
  {
    codigo: 'manutencao',
    nome: 'Setor de Manutenção',
    permissoes: ['ordens_servico.ver', 'ordens_servico.executar_manutencao'],
  },
  {
    codigo: 'seguranca',
    nome: 'Setor de Segurança',
    permissoes: ['ordens_servico.ver', 'ordens_servico.executar_seguranca'],
  },
  {
    codigo: 'diretoria',
    nome: 'Diretoria',
    // Perfil só de consulta: vê, não edita nem configura nada. Quem edita e configura é o Gestor do sistema.
    permissoes: [
      'agenda.ver', 'auditoria.ver', 'biblioteca.ver', 'conteudo.ver', 'contratos.ver',
      'documentos_unidade.administrativo', 'documentos_unidade.juridico', 'documentos_unidade.obras',
      'financeiro.ver', 'food_truck.documentos', 'modulos.ver', 'mudanca.acompanhar', 'org.ver',
      'portal.acessar', 'projetos.ver', 'unidades.ver', 'usuarios.ver', 'veiculos.ver', 'estoque.ver', 'reservas.ver',
      'ordens_servico.ver', 'ordens_servico.consultar_todas',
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
      'exportacao.solicitar', 'financeiro.aprovar_fechamento', 'financeiro.ver', 'food_truck.agendar', 'food_truck.documentos', 'food_truck.gerenciar',
      'modulos.ver', 'mudanca.acompanhar', 'ocorrencias.administrar', 'org.configurar', 'org.ver', 'papeis.gerenciar', 'portal.acessar', 'veiculos.ver', 'veiculos.gerenciar', 'estoque.ver', 'reservas.ver', 'reservas.gerenciar',
      'posse.verificar', 'projetos.excluir', 'projetos.ver', 'servicos.decidir', 'unidades.dados', 'unidades.ver',
      'usuarios.gerenciar', 'usuarios.ver', 'ordens_servico.ver', 'ordens_servico.gerenciar',
    ],
  },
  {
    codigo: 'gerente_administrativo',
    nome: 'Gerente administrativo',
    permissoes: ['org.ver', 'usuarios.ver', 'modulos.ver', 'financeiro.ver', 'financeiro.lancar'],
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
