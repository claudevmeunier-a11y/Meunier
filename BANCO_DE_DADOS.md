# Banco de dados

Versão atual: migrações 0001 a 0006 (ver `db/migrations/`).

## Schemas e tabelas
**plataforma** (catálogo e licenças)
- `organizacoes`, `modulos`, `modulo_dependencias`, `planos`, `plano_modulos`
- `licencas`, `licenca_modulos`: licença por plano, especial ou avulsa, com vigência
- `modulos_organizacao`: habilitação por organização. Desativar atualiza a linha e não apaga dados
- `flags_organizacao`: feature flags por organização
- Função `modulo_ativo(org, modulo)`: regra de ativação (seção ARQUITETURA)
- Função `contexto_organizacao()`: lê `app.organization_id` da transação

**identidade**
- `usuarios` (global): e-mail normalizado, senha em hash, segredo de MFA cifrado, bloqueio por falhas
- `sessoes` (global): token armazenado somente como hash SHA-256; expiração e revogação
- `permissoes` (catálogo) e `conflitos_permissao` (segregação de funções)
- `papeis` e `papel_permissoes` (por organização)
- `participacoes` (usuário × organização) e `participacao_papeis`
- Trigger `participacao_papeis_conflitos`: impede que um participante acumule permissões conflitantes
- Trigger `papel_permissoes_conflitos`: revalida participantes ao acrescentar permissão a um papel atribuído
- `tentativas_acesso`: registro de tentativas de login por IP (limite de 30 em 15 min)
- `usuarios.mfa_ultimo_passo`: último código TOTP aceito, para impedir reuso

**auditoria**
- `eventos`: somente inclusão. Triggers bloqueiam UPDATE, DELETE e TRUNCATE, inclusive para o dono

## Isolamento
- Toda tabela de cliente tem `organizacao_id`, RLS habilitado e `FORCE ROW LEVEL SECURITY`.
- Chaves compostas `(organizacao_id, id)` impedem vínculos entre organizações diferentes.
- Sem contexto de organização, nenhuma linha de cliente é visível.

## Papéis de banco
| Papel | Uso | Privilégios |
|---|---|---|
| `postgres` (ou dono) | migrações e backup | total |
| `meunier_app` | aplicação | sem BYPASSRLS; leitura de catálogo; escrita de clientes; sem UPDATE/DELETE em auditoria |
| `meunier_plataforma` | super admin | BYPASSRLS, mas sem leitura de senhas, sessões, MFA ou vínculos pessoais. Vê apenas `usuarios.id` e `usuarios.email` |

## Convenções
- Chaves primárias UUID (`gen_random_uuid()`).
- Datas com fuso (`timestamptz`); vigências de licença em `date`.
- Nomes em português, sem acentos em identificadores.
- Valores monetários ainda não definidos (módulo financeiro, fase 8). Usar centavos inteiros ao modelar.

## cadastro.proprietarios_unidade (0105)
Proprietários de cada unidade, vindos da lista de membros. Vários por unidade. Colunas: unidade_id, nome, cpf_cifrado (AES-256-GCM), cpf_final (2 dígitos), email, telefone, origem, criado_por, criado_em. RLS com FORCE por organização. Não exige nascimento e sexo (dados do morador, na ficha).

## servicos.fichas_food_truck — exclusão (0106)
- A aplicação pode apagar a ficha (GRANT DELETE). O serviço só permite para fornecedor sem visitas, fila ou vaga fixa, com auditoria.

## servicos.fichas_food_truck — horário do fornecedor (0107)
- `hora_inicio` e `hora_fim` (time, opcionais, os dois juntos). Validados no serviço dentro da faixa `hora_inicio`/`hora_fim` de `parametros_food_truck`. Copiados para `agendamentos_food_truck` ao agendar.
