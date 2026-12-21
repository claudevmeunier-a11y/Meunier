ALTER TABLE servicos.eventos_associacao
  ADD COLUMN imagem bytea,
  ADD COLUMN imagem_tipo text,
  ADD CONSTRAINT evento_imagem_tipo_check CHECK (imagem_tipo IS NULL OR imagem_tipo IN ('image/jpeg','image/png','image/webp')),
  ADD CONSTRAINT evento_imagem_par_check CHECK ((imagem IS NULL) = (imagem_tipo IS NULL)),
  ADD CONSTRAINT evento_imagem_tamanho_check CHECK (imagem IS NULL OR octet_length(imagem) BETWEEN 1 AND 2097152);
GRANT UPDATE (imagem, imagem_tipo) ON servicos.eventos_associacao TO meunier_app;
