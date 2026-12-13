-- 0078 | Foto de cada área comum (miniatura nas reservas). Só imagem, até 5 MB.
ALTER TABLE reservas.espacos ADD COLUMN foto bytea CHECK (foto IS NULL OR length(foto) <= 5242880);
ALTER TABLE reservas.espacos ADD COLUMN foto_tipo text CHECK (foto_tipo IN ('image/jpeg','image/png','image/webp'));
