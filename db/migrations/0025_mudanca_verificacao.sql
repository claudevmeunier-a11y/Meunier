-- 0025 | Autorização de mudança em etapas: CPF cifrado, código no e-mail e confirmação de contato pela administração.
-- Documentos só podem ser anexados depois da verificação do e-mail e da confirmação de contato.

ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN cpf_cifrado text,
  ADD COLUMN cpf_final text CHECK (cpf_final IS NULL OR cpf_final ~ '^[0-9]{2}$'),
  ADD COLUMN email_codigo_hash text,
  ADD COLUMN email_codigo_expira_em timestamptz,
  ADD COLUMN email_codigo_tentativas integer NOT NULL DEFAULT 0,
  ADD COLUMN email_verificado_em timestamptz,
  ADD COLUMN contato_confirmado_em timestamptz,
  ADD COLUMN contato_confirmado_por uuid REFERENCES identidade.usuarios(id);
