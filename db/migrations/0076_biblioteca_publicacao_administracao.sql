-- 0076 | A administração (papel administradora) publica documentos da biblioteca.
-- Sem aprovação em dupla: quem anexa também pode publicar.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'biblioteca.publicar'
  FROM identidade.papeis p
 WHERE p.codigo = 'administradora'
ON CONFLICT DO NOTHING;
