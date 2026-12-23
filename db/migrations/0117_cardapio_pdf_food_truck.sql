-- 0117 | Ficha do Food Truck: cardápio também em PDF (alternativa ao link). Conteúdo público (vai para a Agenda Oficial),
-- por isso não é cifrado. Até 5 MB. Somente inclusão de colunas: nenhum dado existente muda.

ALTER TABLE servicos.fichas_food_truck
  ADD COLUMN IF NOT EXISTS cardapio_pdf bytea,
  ADD COLUMN IF NOT EXISTS cardapio_pdf_nome text CHECK (cardapio_pdf_nome IS NULL OR length(cardapio_pdf_nome) BETWEEN 1 AND 200),
  ADD COLUMN IF NOT EXISTS cardapio_pdf_tamanho integer CHECK (cardapio_pdf_tamanho IS NULL OR cardapio_pdf_tamanho BETWEEN 1 AND 5242880);
