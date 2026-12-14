-- 0081 | Veículo do Food Truck: tipo, marca e modelo, além da placa, para identificação na portaria.
-- Campos preenchidos no cadastro. Fichas antigas ficam sem esses dados até a próxima edição.

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS tipo_veiculo text CHECK (tipo_veiculo IN ('caminhao','van','utilitario','carro','outro')),
  ADD COLUMN IF NOT EXISTS marca_veiculo text CHECK (marca_veiculo IS NULL OR length(marca_veiculo) BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS modelo_veiculo text CHECK (modelo_veiculo IS NULL OR length(modelo_veiculo) BETWEEN 1 AND 60);
