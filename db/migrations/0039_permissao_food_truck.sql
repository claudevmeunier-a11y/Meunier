-- 0039 | Perfil "Food truck": agenda visita à associação (data e categoria). Permissão mínima: food_truck.agendar.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('food_truck.agendar', 'portal_morador', 'Agendar visita de Food Truck à associação')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'food_truck', 'Food truck' FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'food_truck.agendar'
  FROM identidade.papeis p
 WHERE p.codigo = 'food_truck'
ON CONFLICT DO NOTHING;
