-- 0082 | Logout automático por inatividade: cada sessão guarda o último acesso.
-- Sessões sem atividade pelo tempo definido em INATIVIDADE_MINUTOS deixam de valer.

ALTER TABLE identidade.sessoes
  ADD COLUMN IF NOT EXISTS ultimo_acesso_em timestamptz NOT NULL DEFAULT now();
