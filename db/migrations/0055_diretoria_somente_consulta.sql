-- 0055 | Papéis: a Diretoria só consulta. Quem edita e configura tudo é o Gestor do sistema.
-- Também renomeia o card "Agenda de eventos" para "Agenda" (é a mesma agenda: eventos e visitas do food truck).

UPDATE identidade.funcionalidades
   SET titulo = 'Agenda', descricao = 'Eventos da associação e visitas do Food Truck'
 WHERE codigo = 'portal.eventos';

-- Diretoria: sai tudo o que altera.
DELETE FROM identidade.papel_permissoes pp
 USING identidade.papeis p
 WHERE pp.papel_id = p.id AND p.codigo = 'diretoria'
   AND pp.permissao IN ('agenda.criar', 'biblioteca.enviar', 'biblioteca.publicar', 'cadastro.gerenciar', 'unidades.dados', 'comunicados.editar', 'comunicados.publicar', 'conteudo.editar', 'conteudo.publicar', 'financeiro.aprovar_fechamento', 'food_truck.agendar', 'food_truck.gerenciar', 'org.configurar', 'papeis.gerenciar', 'posse.verificar', 'servicos.decidir', 'usuarios.gerenciar', 'projetos.excluir', 'ocorrencias.administrar', 'exportacao.solicitar');

-- Gestor do sistema: recebe o conjunto completo de edição e configuração.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('agenda.criar'), ('agenda.ver'), ('auditoria.ver'), ('biblioteca.enviar'), ('biblioteca.publicar'), ('biblioteca.ver'), ('cadastro.gerenciar'), ('comunicados.editar'), ('comunicados.publicar'), ('conteudo.editar'), ('conteudo.publicar'), ('conteudo.ver'), ('contratos.gerenciar'), ('contratos.ver'), ('documentos_unidade.administrativo'), ('documentos_unidade.juridico'), ('documentos_unidade.obras'), ('exportacao.solicitar'), ('financeiro.aprovar_fechamento'), ('financeiro.ver'), ('food_truck.agendar'), ('food_truck.documentos'), ('food_truck.gerenciar'), ('modulos.ver'), ('mudanca.acompanhar'), ('ocorrencias.administrar'), ('org.configurar'), ('org.ver'), ('papeis.gerenciar'), ('portal.acessar'), ('posse.verificar'), ('projetos.excluir'), ('projetos.ver'), ('servicos.decidir'), ('unidades.dados'), ('unidades.ver'), ('usuarios.gerenciar'), ('usuarios.ver')) AS x(permissao)
 WHERE p.codigo = 'gestor_sistema'
ON CONFLICT DO NOTHING;
