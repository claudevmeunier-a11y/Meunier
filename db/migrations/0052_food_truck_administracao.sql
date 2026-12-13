-- 0052 | Administração do Food Truck: ver fichas e visitas, cancelar visitas.
-- Administrador e Diretoria recebem food_truck.gerenciar. O documento continua com food_truck.documentos.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('food_truck.gerenciar', 'portal_morador', 'Ver fichas e visitas de Food Truck e cancelar visitas')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'food_truck.gerenciar'
  FROM identidade.papeis p
 WHERE p.codigo IN ('administrador', 'diretoria')
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem)
VALUES ('admin.food_truck', 'Food Truck', 'Fichas, visitas e cancelamentos', 'calendario', '/admin/food-truck', 'Administração', 'food_truck.gerenciar', 165)
ON CONFLICT (codigo) DO NOTHING;
