-- 0135 | O mapa de gestão também é do Administrativo.
-- Decisão do dono em 25/12/2026: a Diretoria e a Administração precisam olhar para a mesma tela,
-- com os mesmos números, para falarem da mesma coisa. Não se duplica a tela: dá-se a mesma
-- permissão ao papel de administrador.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'gestao.mapa'
  FROM identidade.papeis p
 WHERE p.codigo = 'administrador'
ON CONFLICT DO NOTHING;
