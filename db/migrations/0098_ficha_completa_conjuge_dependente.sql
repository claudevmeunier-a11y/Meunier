-- 0098 | Ficha completa também para cônjuge e dependentes: CPF cifrado (só os 2 últimos dígitos em claro).
-- A tabela dependente_dados passa a guardar os dados pessoais de cônjuge e dependentes (nascimento, sexo, e-mail, CPF).
-- O CPF é opcional para dependentes (crianças nem sempre têm) e obrigatório para cônjuge (validado no servidor).

ALTER TABLE cadastro.dependente_dados
  ADD COLUMN IF NOT EXISTS cpf_cifrado text,
  ADD COLUMN IF NOT EXISTS cpf_final text CHECK (cpf_final IS NULL OR cpf_final ~ '^[0-9]{2}$');
ALTER TABLE cadastro.dependente_dados DROP CONSTRAINT IF EXISTS dependente_dados_cpf_check;
ALTER TABLE cadastro.dependente_dados ADD CONSTRAINT dependente_dados_cpf_check CHECK ((cpf_cifrado IS NULL) = (cpf_final IS NULL));
