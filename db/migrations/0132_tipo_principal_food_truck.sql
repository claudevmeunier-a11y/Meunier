-- 0132 | Tipo principal do Food Truck: o que ele é, e não tudo o que vende.
-- Decide a regra de um tipo por dia. `tipos_alimento` continua existindo para busca e divulgação.
-- De 1 a 2: quem é dos dois (churros e pastéis) declara os dois e colide com os dois grupos,
-- o que torna o exagero custoso em datas e mantém a classificação honesta.
ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS tipos_principais text[];
ALTER TABLE servicos.fichas_food_truck DROP CONSTRAINT IF EXISTS fichas_ft_tipos_principais_tam;
ALTER TABLE servicos.fichas_food_truck ADD CONSTRAINT fichas_ft_tipos_principais_tam
  CHECK (tipos_principais IS NULL OR (cardinality(tipos_principais) BETWEEN 1 AND 2));
