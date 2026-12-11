-- 0023 | CEP da unidade (endereço: rua, número e CEP).

ALTER TABLE cadastro.unidades ADD COLUMN cep text CHECK (cep IS NULL OR cep ~ '^[0-9]{5}-?[0-9]{3}$');
