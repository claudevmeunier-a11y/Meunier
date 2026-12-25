-- 0130 | Quando a nota foi encaminhada à contabilidade.
--
-- A administração recebe a nota do fornecedor e a repassa à administradora, que
-- é quem lança. Sem esta coluna o sistema sabia que a nota chegou, mas não se
-- ela seguiu — e é a nota que chegou e não seguiu que atrasa o lançamento.
--
-- Preenchida pela captura, ao encontrar o mesmo arquivo num e-mail enviado à
-- contabilidade. Uma vez gravada, não é apagada por uma releitura da caixa de
-- entrada: a mesma nota passa pelos dois lados.
ALTER TABLE servicos.documentos_fiscais ADD COLUMN repassado_em timestamptz;

COMMENT ON COLUMN servicos.documentos_fiscais.repassado_em IS
 'Quando o documento foi visto num e-mail enviado à contabilidade. Nulo: ainda não repassado.';
