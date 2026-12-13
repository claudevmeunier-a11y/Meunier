-- 0047 | Catálogo de funcionalidades (cartões do portal e da administração).
-- Cada funcionalidade só aparece para quem tem a permissão indicada. Sem permissão exigida = visível a qualquer conta logada.
-- Catálogo global, como as permissões: não guarda dados de pessoas.

CREATE TABLE identidade.funcionalidades (
  codigo     text PRIMARY KEY CHECK (length(codigo) BETWEEN 1 AND 60),
  titulo     text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 80),
  descricao  text CHECK (descricao IS NULL OR length(descricao) <= 160),
  icone      text NOT NULL CHECK (icone IN ('casa','saida','pacote','megafone','livro','site','pessoas','escudo','doc','cadeado','ajustes','caixa','calendario','predio')),
  href       text NOT NULL CHECK (href LIKE '/%'),
  grupo      text NOT NULL CHECK (grupo IN ('Portal','Administração')),
  permissao  text REFERENCES identidade.permissoes(codigo),
  ordem      integer NOT NULL,
  ativo      boolean NOT NULL DEFAULT true,
  UNIQUE (href)
);

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
 ('portal.unidade',     'Minha unidade',         'Financeiro, dados e documentos', 'predio',     '/portal/unidade',     'Portal',         NULL,                   10),
 ('portal.agenda',      'Agenda',                'Calendário da associação',       'calendario', '/portal/agenda',      'Portal',         NULL,                   20),
 ('portal.saida',       'Pedido de saída',       'Pedido de saída e mudança',      'saida',      '/portal/saida',       'Portal',         NULL,                   30),
 ('portal.encomendas',  'Encomendas',            'Acompanhe suas encomendas',      'caixa',      '/portal/encomendas',  'Portal',         NULL,                   40),
 ('portal.reservas',    'Reservas',              'Reservas e aulas',               'calendario', '/portal/reservas',    'Portal',         NULL,                   50),
 ('portal.food_truck',  'Food trucks',           'Agende a visita do food truck',  'pacote',     '/portal/food-truck',  'Portal',         'food_truck.agendar',   60),
 ('admin.usuarios',     'Perfis e acessos',      'Pessoas, perfis e acessos',      'pessoas',    '/admin/usuarios',     'Administração',  'usuarios.ver',         110),
 ('admin.conteudo',     'Conteúdo do site',      NULL,                             'site',       '/admin/conteudo',     'Administração',  'conteudo.ver',         120),
 ('admin.comunicados',  'Comunicados',           NULL,                             'megafone',   '/admin/comunicados',  'Administração',  'comunicados.editar',   130),
 ('admin.projetos',     'Projetos',              'Projetos do Setor de Obras',     'doc',        '/admin/projetos',     'Administração',  'projetos.ver',         140),
 ('admin.contratos',    'Contratos',             'Contratos vigentes e vencimentos','doc',       '/admin/contratos',    'Administração',  'contratos.ver',        150),
 ('admin.biblioteca',   'Biblioteca',            NULL,                             'livro',      '/admin/biblioteca',   'Administração',  'biblioteca.ver',       160),
 ('admin.servicos',     'Serviços online',       NULL,                             'doc',        '/admin/servicos',     'Administração',  'servicos.decidir',     170),
 ('admin.posse',        'Documentação de posse', NULL,                             'escudo',     '/admin/posse',        'Administração',  'posse.verificar',      180),
 ('admin.seguranca',    'Segurança',             NULL,                             'cadeado',    '/admin/mfa',          'Administração',  'usuarios.gerenciar',   190),
 ('admin.configuracoes','Configurações',         'Unidades, segurança e configurações','ajustes','/admin/configuracoes','Administração', 'usuarios.gerenciar',   200);

GRANT SELECT ON identidade.funcionalidades TO meunier_app, meunier_plataforma;
