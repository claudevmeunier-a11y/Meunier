-- 0091 | Datas de calendário no fuso da associação (America/Sao_Paulo).
-- O banco roda em UTC: depois das 21h de Brasília, current_date já era "amanhã".
-- Um vínculo criado à noite ficava com início no dia seguinte, e a validação de uma saída no mesmo dia era recusada.
ALTER TABLE cadastro.vinculos ALTER COLUMN inicio SET DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date;
