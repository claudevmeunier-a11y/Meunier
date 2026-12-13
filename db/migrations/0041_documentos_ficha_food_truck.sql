-- 0041 | Ficha do Food Truck: responsável, CPF (cifrado), endereço, placa e documento de identificação (cifrado).
-- Documento e CPF nunca vão para a agenda pública. Acesso ao documento: permissão food_truck.documentos (administração).

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS responsavel_nome text CHECK (responsavel_nome IS NULL OR length(responsavel_nome) BETWEEN 1 AND 200),
  ADD COLUMN IF NOT EXISTS cpf_cifrado text,
  ADD COLUMN IF NOT EXISTS endereco text CHECK (endereco IS NULL OR length(endereco) BETWEEN 1 AND 300),
  ADD COLUMN IF NOT EXISTS placa text CHECK (placa IS NULL OR placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  ADD COLUMN IF NOT EXISTS documento bytea,
  ADD COLUMN IF NOT EXISTS documento_nome text CHECK (documento_nome IS NULL OR length(documento_nome) <= 200),
  ADD COLUMN IF NOT EXISTS documento_tipo text CHECK (documento_tipo IS NULL OR documento_tipo IN ('application/pdf','image/jpeg','image/png')),
  ADD COLUMN IF NOT EXISTS documento_tamanho integer CHECK (documento_tamanho IS NULL OR documento_tamanho BETWEEN 1 AND 5242880);

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('food_truck.documentos', 'portal_morador', 'Ver o documento de identificação da ficha do Food Truck')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'food_truck.documentos'
  FROM identidade.papeis p
 WHERE p.codigo IN ('administrador', 'diretoria')
ON CONFLICT DO NOTHING;
