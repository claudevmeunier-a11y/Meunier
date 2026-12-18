-- 0101 | Foto do perfil do usuário (opcional). Só imagem, até 5 MB.
-- O papel de plataforma continua sem acesso: só lê id e e-mail de identidade.usuarios.
ALTER TABLE identidade.usuarios ADD COLUMN IF NOT EXISTS foto_perfil bytea CHECK (foto_perfil IS NULL OR length(foto_perfil) <= 5242880);
ALTER TABLE identidade.usuarios ADD COLUMN IF NOT EXISTS foto_perfil_tipo text CHECK (foto_perfil_tipo IN ('image/jpeg','image/png','image/webp'));
ALTER TABLE identidade.usuarios ADD CONSTRAINT usuarios_foto_perfil_tipo CHECK ((foto_perfil IS NULL) = (foto_perfil_tipo IS NULL));
