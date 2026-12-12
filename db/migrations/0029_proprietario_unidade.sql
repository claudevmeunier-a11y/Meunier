-- 0029 | Proprietário cadastrado na ficha da unidade (matrícula).
-- Regra: a unidade sempre tem um proprietário. Proprietário e responsável são papéis diferentes.
-- Esta migração só cria a coluna. A obrigatoriedade (NOT NULL) entra na 0030, depois que as unidades
-- existentes forem preenchidas com o proprietário da matrícula.

ALTER TABLE cadastro.unidades
  ADD COLUMN proprietario_nome text CHECK (length(proprietario_nome) BETWEEN 1 AND 120);
