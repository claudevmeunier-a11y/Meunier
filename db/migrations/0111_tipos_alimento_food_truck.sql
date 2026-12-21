-- 0111 | Tipos de alimentos comercializados, independentes da categoria de vaga.
ALTER TABLE servicos.fichas_food_truck ADD COLUMN IF NOT EXISTS tipos_alimento text[] NOT NULL DEFAULT '{}';
