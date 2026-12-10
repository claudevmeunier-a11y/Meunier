-- 0016 | Senha temporária aleatória entregue no papel: troca obrigatória no primeiro acesso e validade.

ALTER TABLE identidade.usuarios
  ADD COLUMN troca_senha_obrigatoria    boolean NOT NULL DEFAULT false,
  ADD COLUMN senha_temporaria_expira_em timestamptz,
  ADD COLUMN senha_temporaria_entregue_em timestamptz;
