-- 0119 | Biblioteca com as 8 pastas aprovadas pelo proprietário (dez/2026):
-- Documentos institucionais, Regulamentos de áreas comuns, Leis, Decretos, Projetos da associação,
-- Comunicação interna (só funcionários), Guias (só funcionários) e Comunicados (geral).
-- As categorias antigas continuam aceitas (histórico); o estatuto passa para "Documentos institucionais".

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT conrelid::regclass AS tabela, conname FROM pg_constraint
            WHERE conrelid IN ('servicos.biblioteca_documentos'::regclass, 'servicos.biblioteca_leitura'::regclass)
              AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%categoria%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tabela, r.conname);
  END LOOP;
END $$;

ALTER TABLE servicos.biblioteca_documentos ADD CONSTRAINT biblioteca_documentos_categoria_check CHECK (categoria IN (
  'documentos_institucionais','regulamentos_areas_comuns','leis','decretos','projetos_associacao','comunicacao_interna','guias','comunicados',
  'estatuto_regulamentos','assembleias','transparencia','formularios','obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
  'atas','regulamento_interno','decretos_leis','notas_fiscais','contratos'));
ALTER TABLE servicos.biblioteca_leitura ADD CONSTRAINT biblioteca_leitura_categoria_check CHECK (categoria IN (
  'documentos_institucionais','regulamentos_areas_comuns','leis','decretos','projetos_associacao','comunicacao_interna','guias','comunicados',
  'estatuto_regulamentos','assembleias','transparencia','formularios','obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
  'atas','regulamento_interno','decretos_leis','notas_fiscais','contratos'));

-- Estatuto e regulamentos -> Documentos institucionais.
UPDATE servicos.biblioteca_documentos SET categoria = 'documentos_institucionais' WHERE categoria = 'estatuto_regulamentos';

-- Leitura: pastas gerais para morador e funcionários; Comunicação interna e Guias só para funcionários.
INSERT INTO servicos.biblioteca_leitura (organizacao_id, categoria, papel_id)
SELECT p.organizacao_id, c.categoria, p.id
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('documentos_institucionais'),('regulamentos_areas_comuns'),('leis'),('decretos'),('projetos_associacao'),('comunicados')) AS c(categoria)
 WHERE p.codigo IN ('morador','diretoria','administrador','gerente_administrativo','juridico','obras')
ON CONFLICT DO NOTHING;
INSERT INTO servicos.biblioteca_leitura (organizacao_id, categoria, papel_id)
SELECT p.organizacao_id, c.categoria, p.id
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('comunicacao_interna'),('guias')) AS c(categoria)
 WHERE p.codigo IN ('diretoria','administrador','gerente_administrativo','juridico','obras')
ON CONFLICT DO NOTHING;
