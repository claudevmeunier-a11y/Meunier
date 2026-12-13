-- Aceite do regulamento do Food Truck no cadastro da ficha.
-- Preenchido na criação da ficha; não é alterado nas atualizações.
ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS regulamento_aceito_em timestamptz;
