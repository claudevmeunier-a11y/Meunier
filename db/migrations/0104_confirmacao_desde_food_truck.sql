-- 0104 | Início da cobrança de confirmação de presença do Food Truck.
-- Antes desta data não há lembrete, falta automática nem falta pendente de tratamento.
ALTER TABLE servicos.parametros_food_truck ADD COLUMN IF NOT EXISTS confirmacao_desde date;
