-- 0090 | Comunicado de saída: responsável pelo atendimento, origem (portal ou administração) e histórico de movimentações.

ALTER TABLE servicos.comunicados_saida
  ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS responsavel_em timestamptz,
  ADD COLUMN IF NOT EXISTS responsavel_por uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'portal',
  ADD COLUMN IF NOT EXISTS aberto_por uuid REFERENCES identidade.usuarios(id);
ALTER TABLE servicos.comunicados_saida DROP CONSTRAINT IF EXISTS comunicados_saida_responsavel_check;
ALTER TABLE servicos.comunicados_saida ADD CONSTRAINT comunicados_saida_responsavel_check
  CHECK ((responsavel_id IS NULL) = (responsavel_em IS NULL));
ALTER TABLE servicos.comunicados_saida DROP CONSTRAINT IF EXISTS comunicados_saida_origem_check;
ALTER TABLE servicos.comunicados_saida ADD CONSTRAINT comunicados_saida_origem_check
  CHECK (origem IN ('portal','administracao') AND ((origem = 'administracao') = (aberto_por IS NOT NULL)));

-- Histórico: somente inclusão. Observação pública pode ser mostrada ao morador; a interna não.
CREATE TABLE IF NOT EXISTS servicos.historico_saida (
  organizacao_id     uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  comunicado_id      uuid NOT NULL,
  acao               text NOT NULL CHECK (length(acao) BETWEEN 1 AND 200),
  observacao_publica text CHECK (observacao_publica IS NULL OR length(observacao_publica) <= 1000),
  observacao_interna text CHECK (observacao_interna IS NULL OR length(observacao_interna) <= 1000),
  usuario_id         uuid REFERENCES identidade.usuarios(id),
  criado_em          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, comunicado_id) REFERENCES servicos.comunicados_saida (organizacao_id, id)
);
ALTER TABLE servicos.historico_saida ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.historico_saida FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.historico_saida;
CREATE POLICY isolamento ON servicos.historico_saida
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON servicos.historico_saida TO meunier_app;
CREATE INDEX IF NOT EXISTS historico_saida_idx ON servicos.historico_saida (organizacao_id, comunicado_id, criado_em);
