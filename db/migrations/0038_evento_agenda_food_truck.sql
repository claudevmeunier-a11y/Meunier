-- 0038 | Guarda o id do evento criado na agenda do Google para cada visita de Food Truck.

ALTER TABLE servicos.agendamentos_food_truck ADD COLUMN IF NOT EXISTS evento_id text CHECK (evento_id IS NULL OR length(evento_id) BETWEEN 1 AND 200);
