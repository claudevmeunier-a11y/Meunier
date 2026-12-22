ALTER TABLE servicos.vagas_fixas_food_truck ADD COLUMN frequencia_semanas smallint NOT NULL DEFAULT 1, ADD COLUMN data_referencia date;

ALTER TABLE servicos.vagas_fixas_food_truck ADD CONSTRAINT vagas_fixas_ft_frequencia_check CHECK (frequencia_semanas IN (1,2)), ADD CONSTRAINT vagas_fixas_ft_referencia_check CHECK ((frequencia_semanas=1 OR data_referencia IS NOT NULL) AND (data_referencia IS NULL OR extract(isodow FROM data_referencia)=dia_semana));

CREATE OR REPLACE FUNCTION servicos.validar_ciclo_vaga_fixa_ft()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE regra record;
BEGIN
  IF NEW.vaga_fixa_id IS NULL THEN RETURN NEW; END IF;
  SELECT v.frequencia_semanas,v.data_referencia,v.dia_semana INTO regra
    FROM servicos.vagas_fixas_food_truck v WHERE v.organizacao_id=NEW.organizacao_id AND v.id=NEW.vaga_fixa_id;
  IF FOUND AND (extract(isodow FROM NEW.data)<>regra.dia_semana OR
     (regra.data_referencia IS NOT NULL AND (NEW.data<regra.data_referencia OR
       (NEW.data-regra.data_referencia) % (7*regra.frequencia_semanas)<>0))) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER validar_ciclo_vaga_fixa_ft BEFORE INSERT ON servicos.agendamentos_food_truck FOR EACH ROW EXECUTE FUNCTION servicos.validar_ciclo_vaga_fixa_ft();

ALTER TABLE servicos.fichas_food_truck ADD COLUMN modalidade_agendamento text NOT NULL DEFAULT 'avulso';

ALTER TABLE servicos.fichas_food_truck ADD CONSTRAINT fichas_ft_modalidade_check CHECK (modalidade_agendamento IN ('avulso','semanal','quinzenal'));

UPDATE servicos.fichas_food_truck f SET modalidade_agendamento='semanal' WHERE EXISTS (SELECT 1 FROM servicos.vagas_fixas_food_truck v WHERE v.organizacao_id=f.organizacao_id AND v.usuario_id=f.usuario_id AND v.ativo);
