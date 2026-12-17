-- 0096 | Cor do veículo do Food Truck, para identificação na portaria.
-- Fichas antigas ficam sem cor até a próxima edição; nas novas, o preenchimento é obrigatório (validado no servidor).

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS cor_veiculo text CHECK (cor_veiculo IS NULL OR length(cor_veiculo) BETWEEN 1 AND 30);
