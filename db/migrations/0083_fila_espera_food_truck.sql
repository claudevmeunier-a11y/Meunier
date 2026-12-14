-- Fila de espera do Food Truck (fase 1): protocolo, estados completos e regras de unicidade.

ALTER TABLE servicos.fila_espera_food_truck ADD COLUMN IF NOT EXISTS protocolo text;

ALTER TABLE servicos.fila_espera_food_truck DROP CONSTRAINT IF EXISTS fila_espera_food_truck_estado_check;
ALTER TABLE servicos.fila_espera_food_truck ADD CONSTRAINT fila_espera_food_truck_estado_check
  CHECK (estado IN ('aguardando','convocada','aceita','recusada','expirada','desistiu','encerrada','cancelada_admin'));

-- Protocolo único por organização.
CREATE UNIQUE INDEX IF NOT EXISTS fila_espera_food_truck_protocolo_uk
  ON servicos.fila_espera_food_truck (organizacao_id, protocolo) WHERE protocolo IS NOT NULL;

-- Uma inscrição ativa por pessoa e data.
CREATE UNIQUE INDEX IF NOT EXISTS fila_espera_food_truck_ativa_uk
  ON servicos.fila_espera_food_truck (organizacao_id, usuario_id, data)
  WHERE estado IN ('aguardando','convocada');

-- Ordem da fila: data e categoria, depois ingresso (criado_em) e id como desempate.
CREATE INDEX IF NOT EXISTS fila_espera_food_truck_ordem_idx
  ON servicos.fila_espera_food_truck (organizacao_id, data, categoria, estado, criado_em, id);
