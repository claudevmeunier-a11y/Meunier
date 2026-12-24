-- 0125 | Mandato: o papel passa a ter vigência, e o papel da tesouraria é criado.
-- Um diretor é também morador. Enquanto o mandato vige, o login soma as ferramentas
-- do cargo ao portal do morador; vencido o mandato, sobra o portal do morador.
-- Nada é revogado à mão: a vigência caduca sozinha.

ALTER TABLE identidade.participacao_papeis
  ADD COLUMN vigente_de  date NOT NULL DEFAULT current_date,
  ADD COLUMN vigente_ate date,
  ADD CONSTRAINT participacao_papeis_vigencia CHECK (vigente_ate IS NULL OR vigente_ate >= vigente_de);

COMMENT ON COLUMN identidade.participacao_papeis.vigente_de IS
  'Primeiro dia do mandato. O papel não vale antes disso.';
-- Encerrar mandato é atualizar a data de fim, não apagar o vínculo: o app precisa de UPDATE.
GRANT UPDATE (vigente_ate) ON identidade.participacao_papeis TO meunier_app;

COMMENT ON COLUMN identidade.participacao_papeis.vigente_ate IS
  'Último dia do mandato, inclusive. Nulo significa sem prazo (papel permanente, como o do morador).';

-- Fonte única dos papéis que valem hoje. Toda checagem de acesso lê daqui, para
-- que um código novo não esqueça a vigência e conceda o que já venceu.
CREATE VIEW identidade.participacao_papeis_vigentes AS
  SELECT *
    FROM identidade.participacao_papeis
   WHERE vigente_de <= current_date
     AND (vigente_ate IS NULL OR vigente_ate >= current_date);
GRANT SELECT ON identidade.participacao_papeis_vigentes TO meunier_app;

-- A segregação de funções só compara papéis que convivem no tempo. Quem foi
-- tesoureiro num mandato e conselheiro noutro não está em conflito.
CREATE OR REPLACE FUNCTION identidade.checar_conflitos_participacao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    WITH perms AS (
      SELECT DISTINCT pp.permissao
        FROM identidade.participacao_papeis pr
        JOIN identidade.papel_permissoes pp
          ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
       WHERE pr.organizacao_id = NEW.organizacao_id
         AND pr.participacao_id = NEW.participacao_id
         -- Convive com o período do papel que está entrando.
         AND pr.vigente_de <= COALESCE(NEW.vigente_ate, 'infinity'::date)
         AND COALESCE(pr.vigente_ate, 'infinity'::date) >= NEW.vigente_de
    )
    SELECT 1 FROM identidade.conflitos_permissao c
     WHERE c.a IN (SELECT permissao FROM perms) AND c.b IN (SELECT permissao FROM perms)
  ) THEN
    RAISE EXCEPTION 'conflito de segregação de funções: papéis incompatíveis para o mesmo participante'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- Os papéis da tesouraria, para cada organização cliente.
-- São dois porque quem lança não encerra a competência: o diretor tesoureiro
-- escritura, e o adjunto confere e fecha o mês. É a mesma razão pela qual o
-- estatuto prevê dois cargos, escrita no banco.
INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, v.codigo, v.nome
  FROM plataforma.organizacoes o
 CROSS JOIN (VALUES
   ('tesouraria',            'Tesouraria'),
   ('tesouraria_fechamento', 'Tesouraria — fechamento')
 ) AS v(codigo, nome)
 WHERE NOT EXISTS (
   SELECT 1 FROM identidade.papeis p
    WHERE p.organizacao_id = o.id AND p.codigo = v.codigo
 );

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, v.permissao
  FROM identidade.papeis p
 CROSS JOIN LATERAL (
   SELECT unnest(CASE p.codigo
     WHEN 'tesouraria'            THEN ARRAY['contabilidade.ver','contabilidade.lancar']
     WHEN 'tesouraria_fechamento' THEN ARRAY['contabilidade.ver','contabilidade.fechar']
   END) AS permissao
 ) AS v
 WHERE p.codigo IN ('tesouraria', 'tesouraria_fechamento')
   AND NOT EXISTS (
     SELECT 1 FROM identidade.papel_permissoes pp
      WHERE pp.organizacao_id = p.organizacao_id AND pp.papel_id = p.id AND pp.permissao = v.permissao
   );
