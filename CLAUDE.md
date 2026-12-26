# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Instruções operacionais — MEUNIER

Especificação completa: [PROMPT_MESTRE.md](PROMPT_MESTRE.md). Em conflito, a especificação prevalece.

Contexto do projeto (de onde veio cada coisa, infraestrutura, decisões já tomadas):
[docs/CONTEXTO.md](docs/CONTEXTO.md). É um retrato de 25/12/2026 — onde divergir do repositório, o
repositório manda.

## Colaboração com ChatGPT e outros desenvolvedores
- Regras comuns a todas as IAs em [AGENTS.md](AGENTS.md); seguir também aqui.
- Antes de começar: `git pull`, ler os commits recentes (`git log -20`), `docs/PENDENCIAS.md`, `docs/STATUS_PROJETO.md` e o fim de `docs/REGISTRO_ATIVIDADES.md`.
- Ramos do Claude Code: `claude/<assunto>`. Em conflito, manter as duas alterações; nunca descartar trabalho de outro agente.
- Ao concluir: atualizar `docs/CHANGELOG.md` e `docs/REGISTRO_ATIVIDADES.md` (e os demais documentos de `docs/` afetados) no mesmo pull request.

## O Golden Park
- O Golden Park Ecolazer Residence é uma **associação de moradores horizontal**, em Mirassol/SP: os moradores vivem em **casas**, não em apartamentos.
- Textos para o morador nunca usam linguagem de prédio: ele **sai de casa** ou **vem até a praça**, nunca "desce". Não usar apartamento, andar, elevador, torre ou bloco ao falar do Golden Park.
- A plataforma continua multi-tenant e atende também condomínios verticais; a regra acima vale para o conteúdo do Golden Park, não para a estrutura de dados.

## Regras de trabalho
- Implementar uma fase por vez. Aguardar aprovação antes de iniciar a próxima.
- Não declarar funcionalidade pronta sem testes.
- Usar somente dados sintéticos em desenvolvimento e testes. Nunca usar dados reais.
- Não contratar serviços pagos, nem criar contas em serviços de terceiros, sem autorização expressa.
- Não gravar credenciais, segredos ou dados pessoais no repositório.
- Atualizar a documentação obrigatória a cada mudança aprovada (ver lista no README).

## Regras de segurança
- Toda tabela de cliente tem `organization_id` e RLS habilitado com `FORCE`.
- Toda operação de cliente roda com `comOrganizacao(...)`. Sem contexto, nada é visível.
- Validar permissões no servidor (`exigir`) e módulos ativos (`plataforma.modulo_ativo`). Ocultar menus não é controle de acesso.
- Auditoria é somente de inclusão. Registrar eventos na mesma transação da ação.
- O papel de plataforma (`meunier_plataforma`) não pode ler senhas, sessões, MFA ou vínculos pessoais.

## Design
- Toda nova interface deve respeitar o [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Usar os componentes e tokens centralizados, nunca cores ou estilos soltos por página.

## Arquitetura de módulos
Hierarquia recomendada (ver [ARQUITETURA.md](docs/ARQUITETURA.md)):
- **Dashboard do Gestor do Sistema** (System Admin Dashboard): módulo Gestor do Sistema, de governança tecnológica da plataforma.
- **Plataforma de Gestão Integrada**, com os módulos da Associação: Diretoria, Administrativo, Obras, Jurídico, Manutenção, Segurança, Food Truck, Restaurante e Morador.
- O Gestor do Sistema é independente dos módulos administrativos e operacionais da Associação.
- Não dar acesso automático do Gestor do Sistema a informações financeiras, jurídicas, pessoais ou administrativas. Esse acesso exige permissão específica e fica registrado em auditoria.
- Preparar a arquitetura para multi-tenant: condomínios e associações diferentes na mesma plataforma, com isolamento de dados, configurações e identidades institucionais.
- Os recursos do Gestor do Sistema ainda não implementados são requisitos de desenvolvimento futuro (ver [ROADMAP.md](ROADMAP.md)). Não implementar sem aprovação de fase.

## Regras permanentes de desenvolvimento
1. Nenhum módulo cria identidade visual própria sem autorização.
2. Toda página nova usa o Design System; estilos soltos por página não são aceitos.
3. Antes de criar um componente, verificar se já existe um compartilhado equivalente.
4. Alterar componente compartilhado exige avaliar o impacto em todos os módulos que o usam.
5. Toda funcionalidade respeita permissões, validadas no servidor.
6. Toda operação sensível tem validação no backend.
7. Toda funcionalidade considera o contexto da organização cliente.
8. Toda alteração relevante é documentada.
9. Funcionalidades existentes são preservadas.
10. A interface prioriza produtividade, clareza e facilidade de uso.
11. Funcionalidade não implementada não aparece como operacional.
12. Alteração estrutural crítica exige autorização.
13. Dados de uma organização nunca ficam acessíveis a outra.
14. Dependência nova exige justificativa técnica.
15. Referências visuais aprovadas não são descartadas sem justificativa.
16. Cada implementação contribui para a evolução sustentável do produto.
17. O menu lateral fica em ordem alfabética (a tela inicial do perfil no topo), aplicado em `ordenarMenu`. "Sair" é sempre o último item. Nas telas sem menu lateral (Gestor do sistema, Administrativo e Diretoria) e no portal do fornecedor do Food Truck, "Sair" é o último item do menu que abre ao clicar na foto do perfil, no cabeçalho — decisão do dono em 26/12/2026, que substitui a regra anterior de deixá-lo solto no cabeçalho.
18. O cabeçalho de todas as telas logadas segue o padrão do Administrativo (`EstruturaAdmin`): logomarca e área à esquerda, conta à direita.
19. Todo perfil tem uma ficha de cadastro, aberta por "Meu perfil": no menu da foto do perfil nas telas sem menu lateral e no portal do fornecedor do Food Truck; no menu lateral nos demais. A foto do cabeçalho abre esse menu, com "Meu perfil" e "Sair" (decisão do dono em 26/12/2026). Dentro da ficha fica a foto do perfil (`EditorFotoPerfil`: adicionar, trocar, editar/recortar e remover).
20. O título de cada tela (cabeçalho da página e aba do navegador) é igual ao nome do botão do menu que a abre.

Padronização (fases e critérios): ver [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), seção 14.

## Comandos
Requer Node 22.9+ e PostgreSQL 16 local (`service postgresql start`). Os testes leem `.env.test`
(modelo em `.env.example`; a base deve ser `meunier_test`).

| Comando | Função |
|---|---|
| `npm test` | Recria `meunier_test`, aplica as migrações e roda tudo (obrigatório antes do commit) |
| `npm test -- tests/reservas.test.ts` | Um arquivo |
| `npm test -- tests/reservas.test.ts -t "morador pede"` | Um caso (trecho do nome) |
| `npm run typecheck` | Obrigatório antes do commit; se falhar por tipos gerados antigos, apagar `.next/types` e `.next/dev/types` |
| `npm run dev` | Servidor local (precisa de `DATABASE_URL`, `MEUNIER_ORG_ID`, `MEUNIER_CHAVE_CIFRA`) |
| `npm run migrar` | Aplica migrações pendentes (`DATABASE_OWNER_URL`) |
| `npm run demo` | Dados sintéticos |
| `npm run tema-escuro` | Obrigatório após mexer em `app/globals.css` (há teste que confere) |

- Não há lint.
- Os testes de backup precisam de `pg_dump`/`pg_restore` 16 e de `MEUNIER_CHAVE_BACKUP`.
- `npm run build` depende de baixar fontes do Google; se a rede bloquear, quem confere é a prévia da Vercel.
- Esta versão do Next.js difere da conhecida: ler o guia em `node_modules/next/dist/docs/` antes de escrever código Next.

## Arquitetura do código
Monólito Next.js (App Router) sobre PostgreSQL, com SQL direto (`pg`), sem ORM.

- `app/`: páginas e Server Actions (`acoes.ts`). Só tratam sessão, formulário e redirecionamento
  (`?ok=` / `?erro=`); a regra fica em `src/`. Áreas: site público, `/admin`, `/portal`, `/diretoria`.
- `src/<domínio>/`: funções `f(pool, ctx, ...)`, com `ctx = { organizacaoId, usuarioId }`. Cada uma
  abre `comOrganizacao` (`src/nucleo/db.ts`), chama `exigir` (`src/autorizacao/permissoes.ts`) e
  registra auditoria (`src/auditoria/registro.ts`). Erros esperados: `src/nucleo/erros.ts`.
- `src/site/`: interface compartilhada, menus e sessão (`sessao.ts`: `exigirAdministracao`,
  `exigirAcessoPortal`). A organização do site vem de `MEUNIER_ORG_ID`.
- `db/migrations/NNNN_nome.sql`: esquema, RLS, grants, permissões e catálogo. O RLS usa
  `plataforma.contexto_organizacao()`. Migração aplicada não se edita; cria-se a próxima.
- Três papéis de banco: dono (migrações), `meunier_app` (site, sujeito a RLS) e `meunier_plataforma`.
- Permissão nova: inserir na migração (vale para organizações existentes) **e** em
  `src/identidade/modelos.ts` (organizações novas).
- Imports: em `app/` e `src/`, sem extensão (`.js` quebra o build do Turbopack); em `app/`, via `@/src/...`.
- Componente `'use client'` só exporta componentes e tipos para o servidor (há teste).
- Testes usam banco real, sem mocks; `tests/apoio.ts` cria organização e usuários sintéticos. Rodam em sequência.
- Rotinas agendadas: `app/api/cron/*`, configuradas em `vercel.json`.

## Publicação
- `main` publica em produção (Vercel). Merge só com autorização expressa; nunca trabalhar direto no `main`.
- Migração em produção (Neon) exige autorização expressa, é aplicada **antes** do merge que depende dela,
  uma por transação, registrando em `public.schema_migrations`.
