-- 0033 | Perfil "Candidato a morador": acompanha os próprios pedidos de mudança (login temporário com senha).
-- Permissão mínima: mudanca.acompanhar. Sem acesso a unidades, fichas ou pedidos de outras pessoas.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('mudanca.acompanhar', 'portal_morador', 'Acompanhar o próprio pedido de autorização de mudança (candidato a morador)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'candidato', 'Candidato a morador' FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'mudanca.acompanhar'
  FROM identidade.papeis p
 WHERE p.codigo = 'candidato'
ON CONFLICT DO NOTHING;
