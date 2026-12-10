-- 0017 | Documentos de mudança passam a ser guardados cifrados (AES-256-GCM).
-- Linhas antigas ficam com cifrado = false (nunca houve produção com dados reais).

ALTER TABLE servicos.documentos_mudanca
  ADD COLUMN cifrado boolean NOT NULL DEFAULT false;
