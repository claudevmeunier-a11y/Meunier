-- 0040 | Ficha do Food Truck: dados fixos usados em todos os agendamentos da pessoa.
-- Uma ficha por pessoa e organização. A aplicação pode criar e atualizar a própria ficha.

CREATE TABLE servicos.fichas_food_truck (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  tipo_comida     text NOT NULL CHECK (tipo_comida IN ('salgado','doce','livre')),
  descricao       text NOT NULL CHECK (length(descricao) BETWEEN 1 AND 500),
  whatsapp        text NOT NULL CHECK (whatsapp ~ '^[0-9]{10,15}$'),
  cardapio_url    text CHECK (cardapio_url IS NULL OR (cardapio_url ~ '^https://' AND length(cardapio_url) <= 500)),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, usuario_id)
);

ALTER TABLE servicos.fichas_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.fichas_food_truck FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.fichas_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.fichas_food_truck TO meunier_app;
