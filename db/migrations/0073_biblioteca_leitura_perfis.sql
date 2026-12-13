-- 0073 | Biblioteca: leitura configurável por perfil; só administração e gestor enviam e excluem.
-- Novas categorias: notas fiscais e contratos.

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'servicos.biblioteca_documentos'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%categoria%'
  LOOP
    EXECUTE format('ALTER TABLE servicos.biblioteca_documentos DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE servicos.biblioteca_documentos ADD CONSTRAINT biblioteca_documentos_categoria_check CHECK (categoria IN (
  'estatuto_regulamentos','assembleias','transparencia','formularios',
  'obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
  'atas','regulamento_interno','decretos_leis','notas_fiscais','contratos'));

-- Quais perfis leem cada categoria.
CREATE TABLE servicos.biblioteca_leitura (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  categoria       text NOT NULL CHECK (categoria IN (
                    'estatuto_regulamentos','assembleias','transparencia','formularios',
                    'obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
                    'atas','regulamento_interno','decretos_leis','notas_fiscais','contratos')),
  papel_id        uuid NOT NULL,
  PRIMARY KEY (organizacao_id, categoria, papel_id),
  FOREIGN KEY (organizacao_id, papel_id) REFERENCES identidade.papeis (organizacao_id, id)
);
ALTER TABLE servicos.biblioteca_leitura ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.biblioteca_leitura FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.biblioteca_leitura
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, DELETE ON servicos.biblioteca_leitura TO meunier_app;

-- O usuário lê a categoria se algum dos seus perfis foi liberado para ela.
CREATE OR REPLACE FUNCTION servicos.pode_ler_categoria(p_org uuid, p_usuario uuid, p_categoria text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
      FROM servicos.biblioteca_leitura l
      JOIN identidade.participacao_papeis pr ON pr.organizacao_id = l.organizacao_id AND pr.papel_id = l.papel_id
      JOIN identidade.participacoes pa ON pa.organizacao_id = pr.organizacao_id AND pa.id = pr.participacao_id
     WHERE l.organizacao_id = p_org AND l.categoria = p_categoria AND pa.usuario_id = p_usuario AND pa.ativo
  );
$$;
GRANT EXECUTE ON FUNCTION servicos.pode_ler_categoria(uuid, uuid, text) TO meunier_app;

-- Permissão para configurar a leitura: só o gestor.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
  ('biblioteca.configurar_leitura', 'documentos', 'Escolher quais perfis leem cada tipo de documento da biblioteca')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'biblioteca.configurar_leitura'
  FROM identidade.papeis p WHERE p.codigo = 'gestor_sistema'
ON CONFLICT DO NOTHING;

-- Diretoria só consulta: não envia, não exclui, não publica.
DELETE FROM identidade.papel_permissoes pp
 USING identidade.papeis p
 WHERE p.organizacao_id = pp.organizacao_id AND p.id = pp.papel_id
   AND p.codigo = 'diretoria' AND pp.permissao IN ('biblioteca.enviar', 'biblioteca.publicar');

-- Leitura padrão: moradores e diretoria leem todas as categorias (como hoje).
INSERT INTO servicos.biblioteca_leitura (organizacao_id, categoria, papel_id)
SELECT p.organizacao_id, c.categoria, p.id
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('estatuto_regulamentos'),('assembleias'),('transparencia'),('formularios'),
   ('obras_engenharia'),('meio_ambiente'),('manuais_orientacoes'),('memoria'),
   ('atas'),('regulamento_interno'),('decretos_leis'),('notas_fiscais'),('contratos')) AS c(categoria)
 WHERE p.codigo IN ('morador', 'diretoria')
ON CONFLICT DO NOTHING;

-- O card da administração só aparece para quem envia documentos (administração e gestor).
UPDATE identidade.funcionalidades SET permissao = 'biblioteca.enviar' WHERE codigo = 'admin.biblioteca';
