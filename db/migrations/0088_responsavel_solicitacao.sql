-- 0088 | Responsável pelo atendimento da autorização de mudança (assumir e atribuir).
-- Sem responsável, o pedido fica disponível para qualquer pessoa com servicos.decidir.

ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS responsavel_em timestamptz,
  ADD COLUMN IF NOT EXISTS responsavel_por uuid REFERENCES identidade.usuarios(id);

ALTER TABLE servicos.autorizacoes_mudanca DROP CONSTRAINT IF EXISTS autorizacoes_mudanca_responsavel_check;
ALTER TABLE servicos.autorizacoes_mudanca ADD CONSTRAINT autorizacoes_mudanca_responsavel_check
  CHECK ((responsavel_id IS NULL) = (responsavel_em IS NULL));

CREATE INDEX IF NOT EXISTS autorizacoes_mudanca_responsavel_idx
  ON servicos.autorizacoes_mudanca (organizacao_id, responsavel_id) WHERE estado = 'aberta';
