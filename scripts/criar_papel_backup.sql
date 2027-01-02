-- Papel usado só pelo backup. O proprietário executa uma vez no SQL Editor do Neon (ramo production),
-- trocando <SENHA> por uma senha longa e aleatória. Não guardar a senha neste arquivo.
-- BYPASSRLS é necessário: sem ele o pg_dump falha nas tabelas com RLS (nunca gera cópia parcial).
CREATE ROLE meunier_backup LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD '<SENHA>';
GRANT pg_read_all_data TO meunier_backup;
ALTER ROLE meunier_backup SET default_transaction_read_only = on;
