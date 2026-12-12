-- 0032 | Condição "morador" na autorização de mudança e documento "comprovante de endereço".
-- Morador apresenta documento de identificação e comprovante de endereço (sem documento de posse nem contrato).

ALTER TABLE servicos.autorizacoes_mudanca DROP CONSTRAINT IF EXISTS autorizacoes_mudanca_condicao_check;
ALTER TABLE servicos.autorizacoes_mudanca ADD CONSTRAINT autorizacoes_mudanca_condicao_check
  CHECK (condicao IN ('proprietario', 'inquilino', 'morador'));

ALTER TABLE servicos.documentos_mudanca DROP CONSTRAINT IF EXISTS documentos_mudanca_tipo_check;
ALTER TABLE servicos.documentos_mudanca ADD CONSTRAINT documentos_mudanca_tipo_check
  CHECK (tipo IN ('documento_identidade', 'comprovante_endereco', 'contrato', 'contrato_aluguel', 'contrato_compra_venda', 'ficha_cadastral', 'outro'));
