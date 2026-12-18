-- 0102 | Perfil "Food truck" passa a se chamar "Fornecedor Food truck" (só o nome exibido; código e permissões não mudam).
UPDATE identidade.papeis SET nome = 'Fornecedor Food truck' WHERE codigo = 'food_truck' AND nome = 'Food truck';
