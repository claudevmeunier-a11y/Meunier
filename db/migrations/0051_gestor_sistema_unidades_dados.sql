-- 0051 | Dados da unidade (identificador, quadra, lote, número, rua, CEP) só para configuração.
-- Administração continua registrando moradores e vínculos (cadastro.gerenciar), mas não altera os dados da unidade.
-- Diretoria e o novo perfil "Gestor do sistema" recebem unidades.dados.

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('unidades.dados', 'cadastro_basico', 'Criar unidades e alterar seus dados (identificador, quadra, lote, endereço)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'gestor_sistema', 'Gestor do sistema'
  FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('diretoria', 'unidades.dados'),
   ('gestor_sistema', 'unidades.dados'),
   ('gestor_sistema', 'unidades.ver'),
   ('gestor_sistema', 'usuarios.ver'),
   ('gestor_sistema', 'usuarios.gerenciar'),
   ('gestor_sistema', 'conteudo.ver'),
   ('gestor_sistema', 'conteudo.editar'),
   ('gestor_sistema', 'conteudo.publicar')
 ) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;
