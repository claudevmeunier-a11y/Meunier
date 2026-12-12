-- 0031 | Propriedade: liga o proprietário (CPF) à matrícula e à unidade.
-- Campos novos na unidade: número da matrícula e CPF do proprietário (cifrado, com chave de busca e final).
-- Chave de busca = HMAC do CPF com segredo fora do banco (variável de ambiente no Vercel). Nunca o CPF em claro.
-- Colunas nullable nesta etapa: as unidades existentes ainda não têm matrícula nem CPF. A obrigatoriedade
-- entra na 0032, depois do preenchimento seguro dos dados.

ALTER TABLE cadastro.unidades
  ADD COLUMN matricula text CHECK (length(matricula) BETWEEN 1 AND 40),
  ADD COLUMN proprietario_cpf_cifrado text,
  ADD COLUMN proprietario_cpf_busca text,
  ADD COLUMN proprietario_cpf_final text CHECK (proprietario_cpf_final IS NULL OR proprietario_cpf_final ~ '^[0-9]{2}$');

-- Uma matrícula não pode estar em duas unidades da mesma organização.
CREATE UNIQUE INDEX unidades_matricula_unica ON cadastro.unidades (organizacao_id, matricula) WHERE matricula IS NOT NULL;

-- Busca do morador pelo CPF (sem abrir o CPF cifrado).
ALTER TABLE cadastro.morador_dados ADD COLUMN cpf_busca text;
CREATE INDEX morador_dados_cpf_busca ON cadastro.morador_dados (organizacao_id, cpf_busca) WHERE cpf_busca IS NOT NULL;
