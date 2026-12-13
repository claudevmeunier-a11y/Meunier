-- 0068 | E-mail opcional do dependente, para receber os comunicados da associação. Guardado na tabela protegida.
ALTER TABLE cadastro.dependente_dados ADD COLUMN IF NOT EXISTS email text
  CHECK (email IS NULL OR (length(email) BETWEEN 6 AND 120 AND email = lower(email) AND email LIKE '%_@_%'));
