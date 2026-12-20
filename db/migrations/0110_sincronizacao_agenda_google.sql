-- Mantém os eventos históricos mesmo após cancelamento ou remoção no Google.
-- Apenas eventos ativos ocupam vagas. Eventos cancelados não geram faltas.
ALTER TABLE servicos.agenda_google_arquivo
  ADD COLUMN ativo boolean NOT NULL DEFAULT true,
  ADD COLUMN sincronizado_em timestamptz;
CREATE INDEX agenda_google_arquivo_ativos_idx
  ON servicos.agenda_google_arquivo (organizacao_id, data, agenda)
  WHERE ativo;
