-- 0119: compromissos da Associação não classificados ficam internos por padrão.
ALTER TABLE servicos.eventos_associacao ADD COLUMN IF NOT EXISTS visibilidade text NOT NULL DEFAULT 'interno' CHECK (visibilidade IN ('interno','publico'));
