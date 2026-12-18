-- 0100 | Identidade visual dos eventos: permite "Cor padrão da agenda" (color_id '0').
-- '0' é só o código interno; no Google o evento fica sem colorId e usa a cor da agenda.

ALTER TABLE servicos.cores_agenda DROP CONSTRAINT IF EXISTS cores_agenda_color_id_check;
ALTER TABLE servicos.cores_agenda ADD CONSTRAINT cores_agenda_color_id_check CHECK (color_id ~ '^([0-9]|1[01])$');
