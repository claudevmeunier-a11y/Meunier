-- 0021 | Inclui a categoria "inquilino" na ficha da unidade (papel do morador aceito pela administração).

ALTER TABLE cadastro.ficha_itens DROP CONSTRAINT IF EXISTS ficha_itens_categoria_check;
ALTER TABLE cadastro.ficha_itens ADD CONSTRAINT ficha_itens_categoria_check
  CHECK (categoria IN ('responsavel','conjuge','dependente','morador','inquilino','contato_emergencia','pet','veiculo'));
