-- 0122 | Três pastas novas na biblioteca (dez/2026), para receber os documentos vindos do Sentinel:
-- Atas, Regulamento interno e Informações úteis. "atas" e "regulamento_interno" já eram categorias
-- aceitas; passam a ser pastas da tela. "informacoes_uteis" é nova (mapa e afins).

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
  'documentos_institucionais','atas','regulamento_interno','regulamentos_areas_comuns','leis','decretos',
  'projetos_associacao','informacoes_uteis','comunicacao_interna','guias','comunicados',
  'estatuto_regulamentos','assembleias','transparencia','formularios','obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
  'decretos_leis','notas_fiscais','contratos'));
ALTER TABLE servicos.biblioteca_leitura ADD CONSTRAINT biblioteca_leitura_categoria_check CHECK (categoria IN (
  'documentos_institucionais','atas','regulamento_interno','regulamentos_areas_comuns','leis','decretos',
  'projetos_associacao','informacoes_uteis','comunicacao_interna','guias','comunicados',
  'estatuto_regulamentos','assembleias','transparencia','formularios','obras_engenharia','meio_ambiente','manuais_orientacoes','memoria',
  'decretos_leis','notas_fiscais','contratos'));

-- Leitura: as três pastas são gerais (morador e funcionários), como as demais pastas públicas.
INSERT INTO servicos.biblioteca_leitura (organizacao_id, categoria, papel_id)
SELECT p.organizacao_id, c.categoria, p.id
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('atas'),('regulamento_interno'),('informacoes_uteis')) AS c(categoria)
 WHERE p.codigo IN ('morador','diretoria','administrador','gerente_administrativo','juridico','obras')
ON CONFLICT DO NOTHING;
