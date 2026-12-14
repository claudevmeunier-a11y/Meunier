-- 0087 | Agenda completa da administração: horário, local, responsável e registro de alteração e cancelamento.
-- Colunas opcionais: eventos antigos continuam como "dia todo". Cancelar só oculta o evento (registro preservado).

ALTER TABLE servicos.eventos_associacao
  ADD COLUMN IF NOT EXISTS hora_inicio time,
  ADD COLUMN IF NOT EXISTS hora_fim time,
  ADD COLUMN IF NOT EXISTS local text,
  ADD COLUMN IF NOT EXISTS responsavel text,
  ADD COLUMN IF NOT EXISTS atualizado_em timestamptz,
  ADD COLUMN IF NOT EXISTS atualizado_por uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS cancelado_por uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS motivo_cancelamento text;

ALTER TABLE servicos.eventos_associacao DROP CONSTRAINT IF EXISTS eventos_associacao_horario_check;
ALTER TABLE servicos.eventos_associacao ADD CONSTRAINT eventos_associacao_horario_check
  CHECK ((hora_fim IS NULL OR hora_inicio IS NOT NULL) AND (hora_fim IS NULL OR hora_fim > hora_inicio));
ALTER TABLE servicos.eventos_associacao DROP CONSTRAINT IF EXISTS eventos_associacao_textos_check;
ALTER TABLE servicos.eventos_associacao ADD CONSTRAINT eventos_associacao_textos_check
  CHECK ((local IS NULL OR length(local) <= 200) AND (responsavel IS NULL OR length(responsavel) <= 120)
     AND (motivo_cancelamento IS NULL OR length(motivo_cancelamento) <= 500));

GRANT UPDATE (titulo, tipo, data, descricao, hora_inicio, hora_fim, local, responsavel,
              atualizado_em, atualizado_por, cancelado_em, cancelado_por, motivo_cancelamento)
  ON servicos.eventos_associacao TO meunier_app;

CREATE INDEX IF NOT EXISTS eventos_associacao_data_idx ON servicos.eventos_associacao (organizacao_id, data);
