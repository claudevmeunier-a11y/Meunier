-- 0103 | Vaga fixa semanal do Food Truck e horário próprio por visita.
-- Uma vaga fixa reserva o mesmo dia da semana para o mesmo fornecedor; a rotina diária
-- cria as visitas das próximas semanas. O horário da vaga (quando diferente do padrão)
-- é copiado para cada visita.

CREATE TABLE IF NOT EXISTS servicos.vagas_fixas_food_truck (
  organizacao_id         uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                     uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id             uuid NOT NULL REFERENCES identidade.usuarios(id),
  dia_semana             smallint NOT NULL CHECK (dia_semana BETWEEN 1 AND 7), -- 1 = segunda … 7 = domingo
  categoria              text NOT NULL CHECK (categoria IN ('salgado','doce','livre')),
  hora_inicio            time,
  hora_fim               time,
  evento_recorrente_id   text CHECK (evento_recorrente_id IS NULL OR length(evento_recorrente_id) <= 200),
  ativo                  boolean NOT NULL DEFAULT true,
  criado_em              timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  CHECK ((hora_inicio IS NULL) = (hora_fim IS NULL)),
  CHECK (hora_inicio IS NULL OR hora_fim > hora_inicio)
);

CREATE UNIQUE INDEX IF NOT EXISTS vagas_fixas_food_truck_ativa_uk
  ON servicos.vagas_fixas_food_truck (organizacao_id, usuario_id, dia_semana) WHERE ativo;

ALTER TABLE servicos.vagas_fixas_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.vagas_fixas_food_truck FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.vagas_fixas_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.vagas_fixas_food_truck TO meunier_app;

ALTER TABLE servicos.agendamentos_food_truck
  ADD COLUMN IF NOT EXISTS hora_inicio time,
  ADD COLUMN IF NOT EXISTS hora_fim time,
  ADD COLUMN IF NOT EXISTS vaga_fixa_id uuid;
