-- 0075 | Responsável pela unidade: marcado no vínculo, na hora do cadastro (administração).
-- Só um responsável ativo por unidade.
ALTER TABLE cadastro.vinculos ADD COLUMN responsavel boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX vinculos_um_responsavel_ativo ON cadastro.vinculos (organizacao_id, unidade_id)
  WHERE responsavel AND fim IS NULL;
