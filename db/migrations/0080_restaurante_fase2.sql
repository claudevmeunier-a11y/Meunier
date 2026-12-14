-- 0080 | Restaurante, fase 2: publicação na agenda central (calendário Restaurante) e cancelamento.
-- Sem aprovação administrativa. Cancelar um evento publicado só o oculta da agenda (registro preservado).

ALTER TABLE servicos.eventos_associacao ADD COLUMN IF NOT EXISTS cancelado_em timestamptz;
GRANT UPDATE (cancelado_em) ON servicos.eventos_associacao TO meunier_app;

ALTER TABLE servicos.eventos_restaurante DROP CONSTRAINT IF EXISTS eventos_restaurante_estado_check;
ALTER TABLE servicos.eventos_restaurante
  ADD COLUMN IF NOT EXISTS evento_associacao_id uuid,
  ADD COLUMN IF NOT EXISTS publicado_em timestamptz,
  ADD COLUMN IF NOT EXISTS cancelado_em timestamptz,
  ADD CONSTRAINT eventos_restaurante_estado_check CHECK (estado IN ('rascunho','publicado','cancelado')),
  ADD CONSTRAINT eventos_restaurante_agenda_fk FOREIGN KEY (organizacao_id, evento_associacao_id)
    REFERENCES servicos.eventos_associacao (organizacao_id, id);
