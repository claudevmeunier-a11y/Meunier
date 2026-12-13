import type pg from 'pg';

/** Modelos de papel criados em toda nova organização. A organização pode ajustá-los depois. */
export const MODELOS_PAPEL = [
  {
    codigo: 'administrador',
    nome: 'Administrador',
    permissoes: [
      'org.ver', 'org.configurar', 'usuarios.ver', 'usuarios.gerenciar',
      'papeis.gerenciar', 'auditoria.ver', 'modulos.ver', 'exportacao.solicitar',
      'conteudo.ver', 'conteudo.editar', 'conteudo.publicar',
      'portal.acessar', 'comunicados.editar', 'comunicados.publicar',
      'cadastro.gerenciar', 'servicos.decidir',
      'biblioteca.ver', 'biblioteca.enviar', 'biblioteca.publicar',
      'documentos_unidade.administrativo', 'documentos_unidade.obras', 'documentos_unidade.juridico',
    ],
  },
  {
    codigo: 'obras',
    nome: 'Setor de Obras',
    permissoes: ['mudancas.obras', 'servicos.decidir'],
  },
  {
    codigo: 'candidato',
    nome: 'Candidato a morador',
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
    permissoes: ['portal.acessar'],
  },
  {
    codigo: 'diretoria',
    nome: 'Diretoria',
    permissoes: [
      'org.ver', 'usuarios.ver', 'auditoria.ver', 'modulos.ver',
      'financeiro.ver', 'financeiro.aprovar_fechamento',
      'conteudo.ver', 'conteudo.publicar',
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
