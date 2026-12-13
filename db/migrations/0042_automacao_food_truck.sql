-- 0042 | Automação do Food Truck: confirmação de visita, lembrete e fila de espera com prazos.
-- A visita muda de estado (agendada, confirmada, cancelada, liberada). O histórico de criação permanece.

ALTER TABLE servicos.agendamentos_food_truck
  ADD COLUMN IF NOT EXISTS estado text NOT NULL DEFAULT 'agendada' CHECK (estado IN ('agendada','confirmada','cancelada','liberada')),
  ADD COLUMN IF NOT EXISTS estado_em timestamptz,
  ADD COLUMN IF NOT EXISTS lembrete_enviado_em timestamptz;

GRANT UPDATE ON servicos.agendamentos_food_truck TO meunier_app;

CREATE TABLE IF NOT EXISTS servicos.fila_espera_food_truck (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  data            date NOT NULL,
  categoria       text NOT NULL CHECK (categoria IN ('salgado','doce','livre')),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  estado          text NOT NULL DEFAULT 'aguardando' CHECK (estado IN ('aguardando','convocada','aceita','expirada','desistiu')),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  convocada_em    timestamptz,
  prazo_em        timestamptz,
  PRIMARY KEY (organizacao_id, id)
);

ALTER TABLE servicos.fila_espera_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.fila_espera_food_truck FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.fila_espera_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.fila_espera_food_truck TO meunier_app;
