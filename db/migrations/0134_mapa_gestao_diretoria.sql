-- 0134 | Mapa de gestão: tela da Diretoria, não do Administrativo.
-- O mapa é instrumento de gestão — a associação inteira em uma tela, com o estado de cada módulo.
-- Quem administra opera um módulo por vez; quem dirige precisa da visão do conjunto. Por isso a
-- permissão é própria e vai para a Diretoria, em vez de reaproveitar uma permissão operacional.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('gestao.mapa', 'portal_morador', 'Ver o mapa de gestão da associação')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'gestao.mapa'
  FROM identidade.papeis p
 WHERE p.codigo IN ('diretoria', 'gestor_sistema')
ON CONFLICT DO NOTHING;
