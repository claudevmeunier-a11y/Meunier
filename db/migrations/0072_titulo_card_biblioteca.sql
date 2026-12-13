-- 0072 | O card do portal passa a se chamar "Biblioteca" (antes "Documentos").
UPDATE identidade.funcionalidades SET titulo = 'Biblioteca' WHERE codigo = 'portal.documentos';
