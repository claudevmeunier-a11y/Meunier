-- 0048 | Cartões de Serviços online: pedidos do morador e análise pela administração.
-- Só dados do catálogo de funcionalidades. Nenhum dado de pessoas.

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
 ('portal.servicos',   'Serviços online',        'Reclamações, sugestões e elogios', 'doc',  '/portal/servicos',   'Portal',        'portal.acessar',        35),
 ('admin.ocorrencias', 'Pedidos dos moradores',  'Analisar e responder pedidos',     'doc',  '/admin/ocorrencias', 'Administração', 'ocorrencias.administrar', 175)
ON CONFLICT (codigo) DO NOTHING;
