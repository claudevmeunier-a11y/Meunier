-- 0093 | Dados comerciais opcionais do Food Truck, usados na publicação da Agenda Oficial.
-- Todos opcionais. Nada aqui é dado pessoal sensível; o WhatsApp só é divulgado com autorização expressa.

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS especialidade text CHECK (especialidade IS NULL OR length(especialidade) BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS instagram text CHECK (instagram IS NULL OR instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  ADD COLUMN IF NOT EXISTS formas_pagamento text[] NOT NULL DEFAULT '{}'
    CHECK (formas_pagamento <@ ARRAY['pix','dinheiro','debito','credito','vale_refeicao']::text[]),
  ADD COLUMN IF NOT EXISTS aceita_encomendas boolean,
  ADD COLUMN IF NOT EXISTS faz_entrega boolean,
  ADD COLUMN IF NOT EXISTS observacao_comercial text CHECK (observacao_comercial IS NULL OR length(observacao_comercial) BETWEEN 1 AND 200),
  ADD COLUMN IF NOT EXISTS whatsapp_divulgacao boolean NOT NULL DEFAULT false;
