-- 0089 | Origem da autorização de mudança: portal/site (padrão) ou aberta pela administração em nome do solicitante.
ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'portal',
  ADD COLUMN IF NOT EXISTS aberto_por uuid REFERENCES identidade.usuarios(id);
ALTER TABLE servicos.autorizacoes_mudanca DROP CONSTRAINT IF EXISTS autorizacoes_mudanca_origem_check;
ALTER TABLE servicos.autorizacoes_mudanca ADD CONSTRAINT autorizacoes_mudanca_origem_check
  CHECK (origem IN ('portal','administracao') AND ((origem = 'administracao') = (aberto_por IS NOT NULL)));
