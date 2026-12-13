-- 0043 | Perfis "Setor jurídico" e "Restaurante".
-- Jurídico: documentos jurídicos das unidades, consulta às unidades e ao financeiro (cobrança).
-- Restaurante: criar eventos na agenda da associação.
-- Obs.: o painel de processos ainda não existe; a permissão dele entra junto com o painel.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('unidades.ver', 'cadastro_basico', 'Consultar as unidades (somente leitura)'),
 ('agenda.criar', 'portal_morador', 'Criar eventos na agenda da associação')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, x.codigo, x.nome
  FROM plataforma.organizacoes o
 CROSS JOIN (VALUES ('juridico', 'Setor jurídico'), ('restaurante', 'Restaurante')) AS x(codigo, nome)
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('juridico', 'documentos_unidade.juridico'), ('juridico', 'unidades.ver'), ('juridico', 'financeiro.ver'), ('restaurante', 'agenda.criar')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;
