-- 0107 | Horário de atendimento definido pelo fornecedor (na ficha), dentro da faixa permitida pela Parametrização.
ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS hora_inicio time,
  ADD COLUMN IF NOT EXISTS hora_fim time;
ALTER TABLE servicos.fichas_food_truck DROP CONSTRAINT IF EXISTS fichas_ft_horario_par;
ALTER TABLE servicos.fichas_food_truck ADD CONSTRAINT fichas_ft_horario_par
  CHECK ((hora_inicio IS NULL) = (hora_fim IS NULL) AND (hora_inicio IS NULL OR hora_fim > hora_inicio));
