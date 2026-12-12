-- 0027 | Autorização de mudança: condição do solicitante (proprietário ou inquilino) e
-- documentos comprovatórios específicos: contrato de aluguel (inquilino) e
-- contrato de compra e venda (proprietário).

ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN condicao text CHECK (condicao IN ('proprietario', 'inquilino'));

ALTER TABLE servicos.documentos_mudanca DROP CONSTRAINT IF EXISTS documentos_mudanca_tipo_check;
ALTER TABLE servicos.documentos_mudanca ADD CONSTRAINT documentos_mudanca_tipo_check
  CHECK (tipo IN ('documento_identidade', 'contrato', 'contrato_aluguel', 'contrato_compra_venda', 'ficha_cadastral', 'outro'));
