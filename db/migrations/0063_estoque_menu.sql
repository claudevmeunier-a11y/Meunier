-- 0063 | Estoque: permissão e item de menu (casca da tela, com abas Almoxarifado e DML).
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('estoque.ver', 'cadastro_basico', 'Ver a área de estoque (almoxarifado e DML)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('administrador', 'estoque.ver'),
   ('diretoria', 'estoque.ver'),
   ('gestor_sistema', 'estoque.ver')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem)
VALUES ('admin.estoque', 'Estoque', 'Almoxarifado e Depósito de Material de Limpeza (DML)', 'pacote', '/admin/estoque', 'Administração', 'estoque.ver', 175)
ON CONFLICT (codigo) DO NOTHING;
