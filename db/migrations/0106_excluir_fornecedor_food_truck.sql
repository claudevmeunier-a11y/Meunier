-- 0106 | Exclusão de fornecedor de Food Truck pela Administração.
-- Só é permitida para fornecedor sem histórico (sem visitas, fila ou vaga fixa); a regra fica no serviço.
GRANT DELETE ON servicos.fichas_food_truck TO meunier_app;
