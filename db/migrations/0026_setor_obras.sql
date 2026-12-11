-- 0026 | Setor de Obras: aprovação digital da autorização de mudança (substitui o carimbo).
-- Só quem tem mudancas.obras aprova. A administração continua analisando, confirmando contato e podendo recusar.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('mudancas.obras', 'portal_morador', 'Aprovar digitalmente a autorização de mudança (Setor de Obras)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'obras', 'Setor de Obras' FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  CROSS JOIN (VALUES ('mudancas.obras'), ('servicos.decidir')) AS x(permissao)
 WHERE p.codigo = 'obras'
ON CONFLICT DO NOTHING;
