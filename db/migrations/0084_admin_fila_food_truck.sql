-- Fila de espera do Food Truck (fase 4): parametrização administrativa e histórico de movimentações.
-- Valores padrão são provisórios, até aprovação administrativa.

CREATE TABLE IF NOT EXISTS servicos.configuracao_fila_food_truck (
  organizacao_id      uuid PRIMARY KEY REFERENCES plataforma.organizacoes(id),
  ativa               boolean NOT NULL DEFAULT true,
  max_por_fila        integer CHECK (max_por_fila IS NULL OR max_por_fila BETWEEN 1 AND 500),
  prazo_minutos       integer NOT NULL DEFAULT 60 CHECK (prazo_minutos BETWEEN 15 AND 1440),
  antecedencia_horas  integer NOT NULL DEFAULT 0 CHECK (antecedencia_horas BETWEEN 0 AND 720),
  horario_limite      time,
  canal_email         boolean NOT NULL DEFAULT true,
  atualizado_em       timestamptz NOT NULL DEFAULT now(),
  atualizado_por      uuid REFERENCES identidade.usuarios(id)
);

ALTER TABLE servicos.configuracao_fila_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.configuracao_fila_food_truck FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.configuracao_fila_food_truck;
CREATE POLICY isolamento ON servicos.configuracao_fila_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.configuracao_fila_food_truck TO meunier_app;

-- Histórico de movimentações da fila: somente inclusão (trilha).
CREATE TABLE IF NOT EXISTS servicos.movimentos_fila_food_truck (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  fila_id         uuid,
  data            date NOT NULL,
  categoria       text NOT NULL CHECK (categoria IN ('salgado','doce','livre')),
  tipo            text NOT NULL,
  detalhe         text,
  usuario_id      uuid REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);

ALTER TABLE servicos.movimentos_fila_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.movimentos_fila_food_truck FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.movimentos_fila_food_truck;
CREATE POLICY isolamento ON servicos.movimentos_fila_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON servicos.movimentos_fila_food_truck TO meunier_app;
CREATE INDEX IF NOT EXISTS movimentos_fila_food_truck_idx ON servicos.movimentos_fila_food_truck (organizacao_id, criado_em);
