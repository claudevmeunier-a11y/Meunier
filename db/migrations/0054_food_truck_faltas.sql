-- 0054 | Faltas e bloqueios do Food Truck.
-- Quem não cancela até as 16h do dia da visita tem falta. A cada 2 faltas há bloqueio:
-- 1 mês, depois 3 meses, depois 6 meses (nas próximas vezes).

ALTER TABLE servicos.agendamentos_food_truck DROP CONSTRAINT IF EXISTS agendamentos_food_truck_estado_check;
ALTER TABLE servicos.agendamentos_food_truck ADD CONSTRAINT agendamentos_food_truck_estado_check
  CHECK (estado IN ('agendada','confirmada','cancelada','liberada','falta'));

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS faltas_pendentes int NOT NULL DEFAULT 0 CHECK (faltas_pendentes BETWEEN 0 AND 1),
  ADD COLUMN IF NOT EXISTS bloqueios_aplicados int NOT NULL DEFAULT 0 CHECK (bloqueios_aplicados >= 0),
  ADD COLUMN IF NOT EXISTS bloqueado_ate date;
