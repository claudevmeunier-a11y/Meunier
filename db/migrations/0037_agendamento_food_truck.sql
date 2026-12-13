-- 0037 | Agendamento de visita de Food Truck à associação.
-- Registro somente de inclusão. Limite por dia e categoria é conferido no serviço (com trava por data).

CREATE TABLE servicos.agendamentos_food_truck (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  data            date NOT NULL,
  categoria       text NOT NULL CHECK (categoria IN ('salgado','doce','livre')),
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  agendado_por    uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);

ALTER TABLE servicos.agendamentos_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.agendamentos_food_truck FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.agendamentos_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON servicos.agendamentos_food_truck TO meunier_app;
