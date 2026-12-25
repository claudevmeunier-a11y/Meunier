# Meunier — contexto consolidado para o Claude Code

Compilado em 25/12/2026 a partir de 18 conversas do Claude.
Finalidade: dar a uma sessão nova do Claude Code todo o contexto do projeto sem precisar reler os chats.
Sugestão de uso: salvar como `docs/CONTEXTO.md` no repositório e referenciá-lo no `CLAUDE.md`.

> **Retrato de 25/12/2026, trazido das conversas do Claude.** Onde este documento divergir do
> repositório, **o repositório manda**. Em 25/12/2026, já estavam desatualizados: a última migração
> (aqui 0130, no repositório 0135), a contagem de testes (aqui ~971, hoje 1055) e o caminho do clone
> de trabalho. A tabela de pessoas foi substituída pelos papéis, sem dados pessoais.

---

## 1. O que é

**Meunier** é a plataforma de gestão da **Associação Golden Park Ecolazer Residence** (Mirassol/SP),
associação de moradores com **657 casas** e 4 km de perímetro. No ar em **www.goldenpark.eco.br**.

É uma associação, não um condomínio — usar "associação" em todos os textos de interface.

Convive com o **Sentinel** (admin.sentinel.dev.br), sistema de terceiros usado para portaria,
ocorrências, documentos, encomendas e reservas. O Meunier é o sistema próprio, que aos poucos
absorve funções do Sentinel.

**Stack:** Next.js, TypeScript, React, Postgres (Neon), Vercel, vitest.

---

## 2. Pessoas

Os nomes, e-mails e unidades da equipe **não ficam no repositório** (regra do CLAUDE.md: não
gravar dados pessoais). Ficam só os papéis, que é o que o código precisa saber:

| Papel | O que faz no sistema |
|---|---|
| Diretor Tesoureiro | Dono do projeto; acessa Diretoria e Gestor do sistema |
| Presidente | Diretoria |
| Gerente | Diretoria / Administrativo |
| Administração | Perfil Administrador: aprova fichas, cuida de agendamentos e faltas |
| Supervisor operacional | Operação |
| Segurança, Manutenção, Engenharia/obras | Setores operacionais |
| Secretária | Administrativo |
| Tesoureiro adjunto | Cadastro pendente |

Para saber quem ocupa cada papel, consultar o dono do projeto ou o cadastro no próprio sistema.

---

## 3. Infraestrutura

**GitHub:** `claudevmeunier-a11y/Meunier`
- Clone de trabalho: `/home/claude/meunier`
- PRs criados e mesclados por `gh api` (`gh pr create` falha; usar `gh api repos/.../pulls` e `-X PUT .../pulls/N/merge`)
- Push: `git -c push.negotiate=true push origin <branch>`
- Clone raso: conflitos exigem `git fetch --depth=50 origin main`

**Vercel:** projeto `meunier2/meunier`, deploy automático no merge para `main`.
- Plano gratuito já atingiu o limite de deploys ("retry in 24 hours")
- Variáveis `DATABASE_URL`, `MEUNIER_ORG_ID`, `MEUNIER_CHAVE_CIFRA` restritas a Production
- Quatro variáveis equivalentes só de Preview
- Claude não tem acesso à conta Vercel

**Neon:** projeto `old-silence-46036495`, banco `neondb`
- Produção: branch `br-proud-rice-beq0nvsn`, endpoint `ep-plain-night-bejfgrap`
- Homologação: branch `br-super-king-be8hk57t` (só estrutura, sem dados)
- Cópia antiga de produção: `homologacao-portais-avaliacoes` (ainda existe)
- Organização: `c0eb63a9-2bce-45e0-8e2e-7440d345d85a`
- Usuário Gestor: `521de2fd-f040-42b2-9690-a35a29c88302`
- Papel food_truck: `594de536-3f5b-4f4d-93fa-e8973f38e98c`
- Neon não é alcançável por psql a partir do sandbox; usar o MCP

**Segredos do GitHub Actions** (registrados pelo usuário, nunca pelo Claude):
`HOMOLOGACAO_DATABASE_OWNER_URL`, `HOMOLOGACAO_APP_SENHA`, `HOMOLOGACAO_PLATAFORMA_SENHA`, `HOMOLOGACAO_CHAVE_CIFRA`

**Workflow "Preparar homologação":** texto de confirmação `ZERAR HOMOLOGACAO`. Ele **apaga** o banco de
destino — nunca apontar para produção. Depois de cada execução, atualizar manualmente o `MEUNIER_ORG_ID` de Preview.

**Outros:** Zoho Mail e Gmail conectados por MCP. Captura de notas fiscais pelo Zoho.

---

## 4. Regras de trabalho (inegociáveis)

1. **Nada é publicado sem um "sim" explícito.** Perguntar "Posso publicar o PR #N no site oficial?" e esperar.
2. **Toda mudança de esquema precisa de aprovação prévia** e é aplicada em produção pelo Claude via Neon,
   **antes** do merge do PR que depende dela.
3. Trabalhar em branches `claude/<assunto>` com PR. Nunca descartar trabalho do usuário.
4. **Sempre consultar o código antes de mudar** (`git pull`, commits recentes): outra IA edita o repo em paralelo.
5. Atualizar `docs/CHANGELOG.md` e `docs/REGISTRO_ATIVIDADES.md` a cada mudança.
6. **Nenhum nome ou dado real de pessoa** em testes ou commits. Dados sintéticos sempre.
7. Claude **não digita senhas nem segredos**, não lê valores de segredo e não faz login no site ao vivo.
8. Senhas nunca por e-mail: usar link de uso único.
9. Relatar com honestidade o que foi e o que não foi verificado.
10. O usuário prefere que o Claude **faça o trabalho**, não que ensine o passo a passo.

### Regras numeradas do CLAUDE.md
- **17** — Menus em ordem alfabética, com a tela inicial do perfil fixada no topo (`topoMenu`)
- **18** — Cabeçalho segue o padrão do Administrativo
- **19** — Todo perfil tem ficha de cadastro aberta por "Meu perfil", com foto
- **20** — O título de cada tela é igual ao nome do botão no menu

---

## 5. Ambiente de teste

```sh
service postgresql start                 # Postgres 16 local
rm -rf .next/dev/types .next/types       # antes do typecheck
npm run typecheck
npm test                                 # vitest, ~971 testes
npm run tema-escuro                      # obrigatório após mexer em globals.css
```

- O gerador do tema escuro **não entende `rgba`** — usar hex no CSS
- Um teste falha se `app/tema-escuro.css` estiver desatualizado
- 3 testes de backup falham de propósito no sandbox (falta `MEUNIER_CHAVE_BACKUP`)
- Variáveis de teste em `.env.test`; banco de simulação `meunier_sim` na porta 3997
- Build de produção não roda no sandbox (fontes do Google bloqueadas) — o CI e a prévia da Vercel conferem

### Migrações
Aplicar com `run_sql_transaction`, uma por transação, terminando com:
```sql
INSERT INTO public.schema_migrations (versao) VALUES ('NNNN_nome.sql');
```
Última aplicada conhecida: **0130**.

---

## 6. Módulos

**Site público** — Localização e Fale conosco no padrão do design system; componentes em
`src/site/publico.tsx`; endereço e horário vêm do conteúdo do site como fonte única (`src/site/localizacao.ts`).

**Administrativo** — painel em 11 fases (prazos, detalhe do processo, lista filtrada, notificações,
agenda, busca, avisos de saída, encaminhamento por setor, fuso de São Paulo); visor interno de PDF (PDF.js);
Ocorrências (antes "Solicitações"), classificadas em reclamação, sugestão e pedido.

**Food Truck** — o módulo mais desenvolvido. Central do Food com abas; 9 vagas fixas semanais;
categorias Salgado / Doce / Livre; fila de espera; confirmação de presença (início em 01/02/2027);
regra de falta com punição escalonada (1/3/6 meses) desde a primeira ausência; cron horário
`/api/cron/food-truck` das 10h às 18h; portal do fornecedor com ficha, agenda, horários de atendimento,
foto com recorte; e-mail de lembrete em HTML com botões assinados de confirmar e cancelar;
aprovação manual da administração; cadastro por e-mail (PR #200, **desligado por padrão**);
convite por link de uso único de 3 dias, com senha temporária como alternativa.
~109 fichas de fornecedores.

**Portal do morador** — tela inicial com caixa de agenda animada; agenda mensal ligada à Agenda Oficial
(migração 0118); busca no cabeçalho limitada ao que o login enxerga; "Minha unidade" com grade de atalhos;
FAQ com busca por radical de palavra; ficha completa para cônjuge e dependentes; Biblioteca com 8 pastas.

**Cadastro** — 657 unidades; 2.137 pessoas importadas; tabela `cadastro.proprietarios_unidade`
(migração 0105); importação por `/admin/unidades/importar-proprietarios`; CPF cifrado no servidor,
por isso a importação tem de passar pelo site. Verificação de posse com documentos na página da unidade.

**Tesouraria** (mais recente) — contabilidade própria em partida dobrada (migrações 0124 e 0125);
dez meses de 2026 escriturados e conferidos ao centavo; **Radar financeiro** (`app/admin/tesouraria`)
em layout escuro, com seletor de período, barras em três níveis até o lançamento, boleto real por unidade,
inadimplência e pontualidade, gráfico de linha e leitura de caixa; **Notas fiscais** com leitor de
XML, PDF e boleto. Migrações 0126 a 0130.

**Segurança** — cabeçalhos em `next.config.mjs` (CSP liberando Google Maps, ViaCEP e worker local do PDF.js;
DENY de framing; nosniff; Referrer-Policy; Permissions-Policy; HSTS); `noindex` e `no-store` em
`/admin`, `/portal`, `/entrar`, `/meu-perfil`, `/acompanhamento`, `/api`; documentado em `SEGURANCA.md`.
**MFA e dupla aprovação estão desligados de propósito e precisam ser reativados antes dos dados reais.**

**Colaboração** — `AGENTS.md` e `docs/` configurados para ChatGPT e Claude Code trabalharem no mesmo repo.

---

## 7. Decisões de negócio registradas

- Taxa e verba de investimento unificadas: cobertura de 2026 em 102,8%, consumo da receita em 97,2%
- Fundo de reserva (5% do estatuto) e aporte ficam fora do custeio
- Boleto de 2027 projetado em ~R$ 898 (variação de 1,2%)
- Conta corrente fecha 2026 negativa; resgate do fundo do 13º
- Kombi (~R$ 40 mil) e trator D170 (~R$ 5 mil) serão vendidos
- Taxa uniforme: 613 pagantes em outubro, 42 inadimplentes (6,4%); pior mês abril (8,7%);
  reajuste entre abril e maio, de R$ 734,07 para R$ 766,44
- Vocabulário: "receitas acessórias" virou **receitas extraordinárias**; "taxa extraordinária" virou **aporte**
- O demonstrativo oficial da Siscar vai à assembleia; as regras gerenciais vivem só no sistema
- Cinco dias tolerados acima do limite de food trucks: 23/12, 24/12, 31/12, 06/01, 07/01
- `PORTAL_DIVULGADO = false` até o lançamento oficial

---

## 8. Pendências

- **PR #201** (login compacto no celular) aberto, aguardando autorização
- Reativar MFA e dupla aprovação antes dos dados reais
- Cadastro de food truck por e-mail: criar apelido `foodtruck@` no Zoho, pôr as variáveis na Vercel,
  aplicar a migração 0126 em produção e testar (passo a passo em `docs/PENDENCIAS.md`)
- Dashboard na tela inicial do Administrativo com tudo que exige atenção do setor, em vermelho —
  falta decidir se é um painel único ou um por perfil
- Dois regulamentos não recebidos: Academia e sala multiuso; Quadras de areia
- Ficha do morador (cadastro próprio, validado pela administração, com dependentes, pets, PDFs e foto)
- Vínculo do morador com a unidade, feito pela administração
- API financeira de boletos
- Cadastro do tesoureiro adjunto (falta o e-mail)
- ~42 fornecedores ainda com e-mail provisório

---

## 9. Índice das conversas

| Data | Conversa | Assunto |
|---|---|---|
| 15–25/12 | [Projeto Meunier no Claude Code](https://claude.ai/chat/94c0cc96-6ec6-455a-9301-a0dbe6678399) | Fio condutor do projeto: painel admin, site público, Food Truck, homologação, PRs #200 e #201 |
| 17/12 | [Ocorrências em aberto no Sentinel](https://claude.ai/chat/502ef4ee-1c93-3afe-b1d0-1afbf98aab35) | Ocorrências, FAQ, convite por e-mail do food truck |
| 17/12 | [Alinhamento de botões e página de ficha](https://claude.ai/chat/181552dd-1c03-3a7b-9a86-2a990b09d2fa) | Food Truck: cron de falta, punições, parametrização |
| 18/12 | [Correção do seletor de cor](https://claude.ai/chat/669fc5d2-2719-3a4e-b7d2-36c621f57144) | PRs #26–#41: agenda, cores, Ocorrências, biblioteca |
| 18/12 | [Cadastro de perfis não atualiza](https://claude.ai/chat/eabd5ea4-4b44-3a4b-a673-f58568472d2a) | PRs #42–#90: menus, fichas, vagas fixas |
| 19/12 | [Atualização de e-mails de fornecedores](https://claude.ai/chat/e7066f56-f040-3a66-b483-e140e0a28249) | Importação de 2.137 proprietários, migração 0105 |
| 19/12 | [Segurança do portal Golden](https://claude.ai/chat/684a43cc-a6ce-3ad4-b05e-7d4bebf10863) | Cabeçalhos de segurança, noindex, SEGURANCA.md |
| 19/12 | [Planilha de moradores e CPF](https://claude.ai/chat/870e89c3-bd52-3ad8-a227-3a096bb68a26) | Extração de moradores do Sentinel |
| 19/12 | [Cadastro de fornecedores por e-mail](https://claude.ai/chat/d34ea2db-88df-3aa6-a499-b4e632381e40) | Conciliação de e-mails pelo WhatsApp |
| 19/12 | [Atualizar e-mails de fornecedores](https://claude.ai/chat/464ebc57-a26b-3a91-b138-4df4b88367b8) | Central do Food, parametrização, e-mail de lembrete |
| 23/12 | [Banco de homologação Neon](https://claude.ai/chat/27a4f106-376e-3a75-bb55-b0e0ac784149) | Criação do branch de homologação |
| 23/12 | [Configuração de segredos no GitHub](https://claude.ai/chat/a29a734d-15f8-3a37-baa1-f95e58cbf1e7) | Segredos, PRs #152–#158, variáveis da Vercel |
| 23/12 | [Relatórios mensais Golden Park](https://claude.ai/chat/4bd48f57-577c-3a0f-9e28-3c3155331fb5) | Siscar e ideia do dashboard financeiro |
| 23/12 | [Análise de quadro do Trello](https://claude.ai/chat/246b2873-74d8-3ac1-bf24-642e1729d048) | Organização do Trello da associação |
| 23/12 | [Botão Sair no menu lateral](https://claude.ai/chat/6b64040c-8537-3ac4-9924-d9684b4eae80) | PRs #155–#196: portal do morador, biblioteca, menus |
| 24/12 | [Documentos do Sentinel para o site](https://claude.ai/chat/dcf4d144-eb44-3a3d-bc61-1a788173062d) | 35 documentos migrados, migração 0122 |
| 25/12 | [Revisão dos documentos da Siscar](https://claude.ai/chat/685e99de-0fcf-3aec-8125-2a78ca945a0f) | Tesouraria, Radar financeiro, notas fiscais, migrações 0124–0130 |
| 23–25/12 | Esta conversa | Relatório de encomendas, artes do telão, comunicado no Sentinel |

---

## 10. O que este documento não cobre

- **Anexos e imagens** das conversas: não são acessíveis pela busca. Se precisar de um arquivo,
  abra a conversa indicada no índice.
- **Conversas dentro de Projetos:** a busca só alcança chats fora de projetos. Se houver trabalho
  do Meunier dentro de um Projeto, ele não está aqui.
- **Senhas, chaves e segredos:** nenhum valor foi registrado, de propósito. Só os nomes das variáveis.
