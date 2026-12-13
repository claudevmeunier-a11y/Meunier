-- 0071 | A administração (papel administradora) vê, anexa e exclui documentos da biblioteca.
-- Exclusão = arquivar as versões (nada é apagado; o histórico fica registrado).
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('biblioteca.ver'), ('biblioteca.enviar')) AS x(permissao)
 WHERE p.codigo = 'administradora'
ON CONFLICT DO NOTHING;
