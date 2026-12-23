-- A Agenda Oficial é somente leitura para moradores; não concede agenda.criar.
INSERT INTO identidade.papel_permissoes (organizacao_id,papel_id,permissao)
SELECT organizacao_id,id,'agenda.ver' FROM identidade.papeis WHERE codigo='morador'
ON CONFLICT DO NOTHING;
