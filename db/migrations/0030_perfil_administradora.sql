-- 0030 | Perfil da administradora: verifica o documento de posse e informa o proprietário da unidade.
-- Permissão mínima: posse.verificar. Não aprova mudança nem decide outros itens.
-- Obs.: a obrigatoriedade do proprietário (NOT NULL) passa para a 0031.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('posse.verificar', 'portal_morador', 'Verificar o documento de posse ou de aluguel e informar o proprietário da unidade (administradora)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'administradora', 'Administradora' FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'posse.verificar'
  FROM identidade.papeis p
 WHERE p.codigo = 'administradora'
ON CONFLICT DO NOTHING;
