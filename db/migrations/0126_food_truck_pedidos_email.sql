-- Pedidos de cadastro de Food Truck recebidos por e-mail (foodtruck@...).
-- Cada mensagem é registrada uma única vez (idempotência pelo identificador da mensagem)
-- e guarda o que o sistema fez com ela. Só inclusão: o registro não é alterado nem apagado.

CREATE TABLE servicos.pedidos_cadastro_food_truck_email (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  mensagem_id     text NOT NULL CHECK (length(mensagem_id) BETWEEN 1 AND 500),
  remetente_email text NOT NULL CHECK (length(remetente_email) BETWEEN 3 AND 200),
  remetente_nome  text CHECK (remetente_nome IS NULL OR length(remetente_nome) <= 120),
  resultado       text NOT NULL CHECK (resultado IN ('conta_criada', 'ja_cadastrado', 'ignorado', 'limite')),
  motivo          text CHECK (motivo IS NULL OR length(motivo) <= 200),
  usuario_id      uuid REFERENCES identidade.usuarios(id),
  recebido_em     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, mensagem_id)
);

CREATE INDEX pedidos_cadastro_ft_email_remetente ON servicos.pedidos_cadastro_food_truck_email (organizacao_id, remetente_email, recebido_em);

ALTER TABLE servicos.pedidos_cadastro_food_truck_email ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.pedidos_cadastro_food_truck_email FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.pedidos_cadastro_food_truck_email
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON servicos.pedidos_cadastro_food_truck_email TO meunier_app;
