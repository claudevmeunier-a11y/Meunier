-- 0086 | Prazos de atendimento por tipo de solicitação, cadastrados pelo Gestor do Sistema (sistema.configurar).
-- Prazo em dias corridos a partir da abertura. Sem prazo cadastrado, a solicitação fica "Sem prazo".

CREATE TABLE IF NOT EXISTS servicos.prazos_solicitacao (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  tipo            text NOT NULL CHECK (tipo IN ('mudanca','saida')),
  dias            integer NOT NULL CHECK (dias BETWEEN 1 AND 180),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  atualizado_por  uuid NOT NULL REFERENCES identidade.usuarios(id),
  PRIMARY KEY (organizacao_id, tipo)
);

ALTER TABLE servicos.prazos_solicitacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.prazos_solicitacao FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.prazos_solicitacao;
CREATE POLICY isolamento ON servicos.prazos_solicitacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.prazos_solicitacao TO meunier_app;
