-- 0065 | Como a pessoa quer ser chamada (apelido). Usado na saudação de boas-vindas. Opcional.
ALTER TABLE identidade.usuarios ADD COLUMN IF NOT EXISTS apelido text
  CHECK (apelido IS NULL OR length(apelido) BETWEEN 1 AND 40);
