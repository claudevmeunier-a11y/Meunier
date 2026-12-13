-- 0070 | Documentos da associação para o morador: novas categorias na biblioteca
-- (atas, regulamento interno, decretos e leis), leitura da biblioteca pelo morador
-- e o card "Documentos" no portal.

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
  'atas','regulamento_interno','decretos_leis'));

-- Morador passa a ler a biblioteca publicada (somente leitura).
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'biblioteca.ver'
  FROM identidade.papeis p
 WHERE p.codigo = 'morador'
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
  ('portal.documentos', 'Documentos', 'Atas, estatuto, regulamentos, decretos e leis', 'livro', '/portal/documentos', 'Portal', 'biblioteca.ver', 35)
ON CONFLICT (codigo) DO NOTHING;
