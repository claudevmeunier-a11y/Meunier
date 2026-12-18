-- 0104 | Início da cobrança de confirmação de presença do Food Truck.
-- Antes desta data não há lembrete, falta automática nem falta pendente de tratamento.
ALTER TABLE servicos.parametros_food_truck ADD COLUMN IF NOT EXISTS confirmacao_desde date;

-- Presença registrada pela Administração: a visita sai de "Aguardando tratamento" e vai para "Realizada".
ALTER TABLE servicos.agendamentos_food_truck
  ADD COLUMN IF NOT EXISTS presenca_registrada_em timestamptz,
  ADD COLUMN IF NOT EXISTS presenca_registrada_por uuid;
