-- 0094 | Aprovação do cadastro do Food Truck pela Administração.
-- Cadastros novos entram "em_analise"; a Administração aprova ou solicita correção (com motivo).
-- Só cadastro aprovado agenda, entra na fila ou aceita vaga. Fichas existentes ficam aprovadas para não bloquear quem já opera.

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS situacao_cadastro text NOT NULL DEFAULT 'aprovado'
    CHECK (situacao_cadastro IN ('em_analise','aprovado','correcao')),
  ADD COLUMN IF NOT EXISTS analisado_em timestamptz,
  ADD COLUMN IF NOT EXISTS analisado_por uuid REFERENCES identidade.usuarios(id),
  ADD COLUMN IF NOT EXISTS motivo_correcao text CHECK (motivo_correcao IS NULL OR length(motivo_correcao) BETWEEN 10 AND 500);

-- A partir daqui, fichas novas começam em análise (as existentes já receberam "aprovado" acima).
ALTER TABLE servicos.fichas_food_truck ALTER COLUMN situacao_cadastro SET DEFAULT 'em_analise';
