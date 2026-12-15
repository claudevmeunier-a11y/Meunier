-- 0095 | Identidade visual dos eventos da Agenda Oficial: cor (colorId do Google Calendar) por tipo de publicação.
-- Sem linha, vale o padrão definido no código. Só o Gestor do Sistema (sistema.configurar) altera; fica na auditoria.

CREATE TABLE IF NOT EXISTS servicos.cores_agenda (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  chave           text NOT NULL CHECK (chave IN ('food_truck_salgado','food_truck_doce','food_truck_livre','restaurante','associacao')),
  color_id        text NOT NULL CHECK (color_id ~ '^([1-9]|1[01])$'),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  atualizado_por  uuid NOT NULL REFERENCES identidade.usuarios(id),
  PRIMARY KEY (organizacao_id, chave)
);

ALTER TABLE servicos.cores_agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.cores_agenda FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.cores_agenda;
CREATE POLICY isolamento ON servicos.cores_agenda
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.cores_agenda TO meunier_app;
