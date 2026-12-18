-- 0097 | Regras de agendamento do Food Truck editáveis pelo Gestor do sistema.
-- Sem linha gravada, valem os padrões do sistema (os mesmos que estavam fixos no código).

CREATE TABLE IF NOT EXISTS servicos.parametros_food_truck (
  organizacao_id    uuid PRIMARY KEY REFERENCES plataforma.organizacoes(id),
  vagas_salgado     integer NOT NULL CHECK (vagas_salgado BETWEEN 0 AND 6),
  vagas_doce        integer NOT NULL CHECK (vagas_doce BETWEEN 0 AND 6),
  vagas_livre       integer NOT NULL CHECK (vagas_livre BETWEEN 0 AND 6),
  visitas_semana    integer NOT NULL CHECK (visitas_semana BETWEEN 1 AND 7),
  visitas_mes       integer NOT NULL CHECK (visitas_mes BETWEEN 1 AND 31),
  hora_inicio       integer NOT NULL CHECK (hora_inicio BETWEEN 12 AND 22),
  hora_fim          integer NOT NULL CHECK (hora_fim BETWEEN 13 AND 23),
  hora_limite       integer NOT NULL CHECK (hora_limite BETWEEN 11 AND 18),
  meses_falta_1     integer NOT NULL CHECK (meses_falta_1 BETWEEN 1 AND 12),
  meses_falta_2     integer NOT NULL CHECK (meses_falta_2 BETWEEN 1 AND 12),
  meses_falta_3     integer NOT NULL CHECK (meses_falta_3 BETWEEN 1 AND 12),
  cancela_a_partir  integer NOT NULL CHECK (cancela_a_partir BETWEEN 0 AND 3),
  atualizado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_por    uuid REFERENCES identidade.usuarios(id),
  CHECK (hora_limite < hora_inicio AND hora_inicio < hora_fim)
);

ALTER TABLE servicos.parametros_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.parametros_food_truck FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.parametros_food_truck;
CREATE POLICY isolamento ON servicos.parametros_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.parametros_food_truck TO meunier_app;
