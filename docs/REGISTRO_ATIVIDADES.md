# Registro de atividades (ChatGPT, Claude Code e demais desenvolvedores)

Uma entrada por atividade concluída, mais recente no topo. Modelo em [AGENTS.md](../AGENTS.md).

## 26/12/2026 — Contratos: vencimento lido do PDF (Claude Code)
Pedido do dono: ao subir o contrato, ler e preencher o vencimento. `src/contratos/leitura.ts`, ação e tela
de Contratos, `tests/contratos_leitura.test.ts`. Conservador: só preenche com indicação única.
Pendente: OCR para contratos apenas digitalizados (exige decisão do dono); o módulo não edita contrato já
cadastrado. `npm test` 1115 passando e 6 ignorados, typecheck limpo. Tela não conferida em navegador.

### 2026-12-25 — Claude Code — Food Truck: link de primeiro acesso enviado pela Administração
- Atividade: na ficha do fornecedor, em "Acesso ao portal", a Administração registra o e-mail que o fornecedor informou e envia o link de primeiro acesso (72 h, uso único, sem senha no e-mail).
- Motivo: ninguém tem acesso ainda. As 111 contas estão ativas, mas nenhuma senha temporária foi entregue e só uma pessoa já teve link; 33 seguem com endereço provisório `pendente.%@cadastro.goldenpark.invalid`. O caminho de "Esqueci minha senha" foi descartado como primeiro contato: o link dura 60 minutos, admite 3 pedidos por hora e confunde quem nunca teve senha. O proprietário preferiu que os 33 informem o e-mail e a associação envie, em vez de convite em lote.
- Arquivos modificados: src/servicos/food_truck_primeiro_acesso.ts; app/admin/food-truck/fornecedores/acoes.ts e [usuarioId]/page.tsx; tests/food_truck_primeiro_acesso.test.ts; docs.
- Decisões técnicas: sem migração — usa `identidade.redefinicoes_senha`, a mesma tabela do cadastro por e-mail, com 72 h em vez dos 60 minutos da redefinição comum. O envio é recusado enquanto o e-mail for provisório (`pendente.%` ou `.invalid`), porque o convite não chegaria a lugar nenhum; `.invalid` é a convenção de endereço provisório já usada na tela de acesso. Registrar o e-mail e enviar o link ficaram na mesma ação, para a Administração resolver em um passo o que o fornecedor informou pelo WhatsApp. Troca de e-mail confere duplicidade em `identidade.usuarios`, que é único. Dois eventos de auditoria: `food_truck.email_acesso_definido` e `food_truck.primeiro_acesso_enviado`. A senha temporária permanece como alternativa.
- Testes realizados: 6 testes novos, incluindo validade de 72 h, uso único do link, duplicidade de e-mail e autorização; suíte completa (998 passando) e typecheck ok. As 3 falhas de `tests/backup.test.ts` são anteriores e locais (falta `MEUNIER_CHAVE_BACKUP` no `.env.test`).
- Resultado da publicação: PR aberto, aguardando autorização.
- Pendências e próxima etapa: enviar o link aos 78 com e-mail verdadeiro e, conforme os 33 informarem o endereço, registrar e enviar. A ativação do Zoho deixa de ser pré-requisito para abrir o sistema.

### 2026-12-25 — Claude Code — Food Truck: anulação da punição de falta pela Administração
- Atividade: botão "Anular punição" na ficha do fornecedor, com motivo obrigatório. Remove o bloqueio, devolve a contagem de bloqueios aplicados e registra o motivo na auditoria.
- Motivo: a partir de 1º/2/2027 o sistema aplica punição sozinho, e não havia como desfazer — uma falta aplicada ficava aplicada, com ajuste só por acesso direto ao banco. O proprietário levantou a hipótese de aceitar justificativa com foto; foi descartada em conjunto, porque reabriria a negociação que o prazo de cancelamento fecha, obrigaria a Administração a julgar se a foto é daquele carro e daquele dia, e levaria a mesma desculpa a ser aceita para um e recusada para outro. A saída foi manter a regra dura e dar à Administração uma exceção caso a caso, rastreável.
- Arquivos modificados: src/servicos/food_truck_punicao.ts; app/admin/food-truck/fornecedores/acoes.ts e [usuarioId]/page.tsx; tests/food_truck_punicao.test.ts; docs.
- Decisões técnicas: sem migração — usa as colunas existentes. A visita continua com estado `falta`, porque foi o que aconteceu; anular altera só a pena (`bloqueado_ate` e `bloqueios_aplicados`), o que evita gravar no histórico algo que não ocorreu. Decrementa a contagem para que a próxima falta não seja punida como se esta tivesse valido. Visitas canceladas pelo bloqueio não são restauradas, porque a vaga pode já ter sido ocupada por outro fornecedor. Motivo com mínimo de 10 caracteres, porque ele é o que justifica a exceção na auditoria.
- Testes realizados: 6 testes novos, incluindo autorização e isolamento entre organizações; suíte completa (992 passando) e typecheck ok. As 3 falhas de `tests/backup.test.ts` são anteriores e locais (falta `MEUNIER_CHAVE_BACKUP` no `.env.test`).
- Resultado da publicação: PR aberto, aguardando autorização.
- Pendências e próxima etapa: acompanhar o primeiro ciclo de faltas a partir de 1º/2/2027, quando a confirmação de presença entra em vigor.

### 2026-12-25 — Claude Code — Food Truck: tipo principal, um por dia e vaga Diversos aberta à fila
- Atividade: tipo principal na ficha (1 a 2), regra de um Food Truck de cada tipo principal por dia e abertura da vaga Diversos à fila de espera a 24 horas da visita, com agendamento automático.
- Motivo: o proprietário quis limitar a repetição de um mesmo tipo de comida no mesmo dia. Os dados mostraram que a vaga Diversos fica vazia em 65% dos dias (medido sem os fornecedores especiais, que o sistema já exclui das quatro vagas), enquanto o salgado lota em 45%. Abrir a vaga sem a regra de tipo permitiria dois do mesmo tipo na mesma noite, então as duas entraram juntas.
- Arquivos modificados: db/migrations/0132_tipo_principal_food_truck.sql; src/servicos/food_truck_ficha.ts, food_truck.ts, food_truck_automacao.ts e food_truck_rotina.ts; app/portal/food-truck/componentes.tsx, tipos-comida-dropdown.tsx, acoes.ts e agendar/page.tsx; tests/food_truck_tipo_principal.test.ts; docs.
- Decisões técnicas: o tipo principal é separado de `tipos_alimento` porque a lista é livre e sem limite — bloquear por qualquer tipo em comum travaria quem marcou muitos e ensinaria o fornecedor a declarar menos, estragando a classificação. O limite de 2 torna o exagero custoso em datas, já que cada tipo declarado é um grupo a mais com que se colide. A regra olha o dia inteiro, e não a vaga, porque categoria e tipo são coisas diferentes. Entrar na fila não confere o tipo (o conflito pode desaparecer por cancelamento); a conferência fica na convocação e na promoção, por fragmento SQL compartilhado (`tipoPrincipalOcupadoSQL`). A promoção agenda direto em vez de convocar, porque a 24 horas de distância um prazo de 30 minutos se perderia, e respeita o horário limite da fila no próprio dia. Ficha sem tipo principal é neutra, para a regra entrar junto com a classificação das 110 fichas ainda sem tipo.
- Testes realizados: 7 testes novos; suíte completa (986 passando) e typecheck ok. As 3 falhas de `tests/backup.test.ts` são anteriores e locais (falta `MEUNIER_CHAVE_BACKUP` no `.env.test`).
- Resultado da publicação: PR aberto, aguardando autorização. Migração 0132 não aplicada em produção.
- Pendências e próxima etapa: aplicar a migração 0132 em produção (com autorização) e classificar as fichas — 110 das 111 ainda estão sem tipo principal, e a regra só passa a valer conforme forem preenchidas.

### 2026-12-25 — Claude Code — Food Truck: ordem e resposta do teto diário no cadastro por e-mail
- Atividade: no pedido de cadastro por e-mail, a checagem de "já tem acesso" passou para antes do teto diário, e o teto passou a responder ao fornecedor e a avisar a Administração.
- Motivo: os dois defeitos apareceriam juntos no lançamento. Dos 111 fornecedores, 33 não têm e-mail e escreveriam no mesmo dia; com teto de 20, treze criariam conta nenhuma e, pela ordem antiga, os 78 que já têm cadastro também seriam barrados depois do vigésimo. Sem resposta, todos reenviariam e cairiam no limite de um pedido por remetente a cada 24 h.
- Arquivos modificados: src/servicos/food_truck_cadastro_email.ts; tests/food_truck_cadastro_email.test.ts; docs.
- Decisões técnicas: o teto conta só `conta_criada`, então atender antes quem já tem vínculo não afrouxa o limite — apenas deixa de punir quem não o consome. Só o teto diário responde; pedido repetido em 24 h continua em silêncio, para não realimentar envios em série. O motivo virou constante (`TETO_DIARIO`), já que agora decide o fluxo e não só o registro.
- Testes realizados: 2 testes novos; suíte completa (979 passando) e typecheck ok. As 3 falhas de `tests/backup.test.ts` são anteriores e locais (falta `MEUNIER_CHAVE_BACKUP` no `.env.test`).
- Resultado da publicação: PR aberto, aguardando autorização.
- Pendências e próxima etapa: avaliar limite de fornecedores por tipo de comida (pedido do proprietário em 25/12); hoje 110 das 111 fichas estão sem `tipos_alimento`, então a regra só teria efeito conforme os fornecedores classificarem a ficha.

### 2026-12-25 — Claude Code — Food Truck: vínculo de pedido por e-mail a ficha existente
- Atividade: tela "Vincular cadastro" na Central do Food Truck, para a Administração apontar que um pedido recebido por e-mail é de um fornecedor que já tem ficha. O e-mail verdadeiro passa para a ficha existente, que preserva histórico, visitas futuras e vaga fixa; a conta aberta pelo pedido é removida e o fornecedor recebe um novo link de primeiro acesso.
- Motivo: dos 111 fornecedores em produção, 33 estão com e-mail provisório (`pendente.%`) porque foram cadastrados a partir do grupo de WhatsApp e nunca informaram o endereço. Todos os 33 têm histórico, 7 têm visitas futuras e 4 têm vaga fixa. Sem o vínculo, o pedido por e-mail criaria um cadastro paralelo e deixaria tudo isso órfão.
- Arquivos modificados: src/servicos/food_truck_vinculo_cadastro.ts; app/admin/food-truck/vinculos/page.tsx e acoes.ts; src/site/admin/navegacao_food_truck.tsx; app/admin/food-truck/fornecedores/page.tsx; tests/food_truck_vinculo_cadastro.test.ts; docs.
- Decisões técnicas: sem migração — o vínculo usa as tabelas existentes. O e-mail é único em `identidade.usuarios`, então o endereço da conta do pedido é liberado antes de passar para a ficha antiga. Só entra na lista o pedido sem histórico, e o vínculo é recusado se a conta já tiver visitas, fila ou vaga fixa. Os campos que o fornecedor preencheu completam a ficha antiga por `coalesce`, sem apagar o que ela já tem. O registro de pedidos continua só de inclusão: o vínculo sai da lista porque a participação da conta removida deixa de estar ativa. A sugestão por WhatsApp é só ordenação — a escolha é sempre da Administração, e o vínculo vai para a auditoria.
- Testes realizados: 4 testes novos; suíte completa (978 passando) e typecheck ok. As 3 falhas de `tests/backup.test.ts` são anteriores e locais (falta `MEUNIER_CHAVE_BACKUP` no `.env.test`), confirmadas sem as alterações desta atividade.
- Resultado da publicação: PR aberto, aguardando autorização.
- Pendências e próxima etapa: duas correções no pedido por e-mail, ainda não aprovadas — (1) a cota diária de 20 contas novas é verificada antes de checar se o remetente já tem cadastro, então, atingido o teto, até quem já é cadastrado deixa de receber a orientação de senha; (2) quando a cota estoura, nenhuma resposta é enviada, e o fornecedor fica sem retorno.

### 2026-12-24 — Claude Code — Food Truck: pedido de cadastro por e-mail
- Atividade: recebimento automático de pedidos de cadastro enviados a foodtruck@goldenpark.eco.br, com criação da conta pendente, resposta com passo a passo e link de primeiro acesso, e aviso à Administração. Aprovação continua manual.
- Arquivos modificados: db/migrations/0126_food_truck_pedidos_email.sql; src/servicos/food_truck_cadastro_email.ts e food_truck_cadastro_email_entrada.ts; app/api/food-truck/pedido-cadastro/route.ts; tests/food_truck_cadastro_email.test.ts; .env.example; docs.
- Decisões técnicas: nenhuma senha por e-mail (link de uso único, 72 h, na tabela de redefinição); conta criada sem ficha, que segue o fluxo de aprovação existente; registro só de inclusão por mensagem (idempotente); filtros contra respostas automáticas, listas, próprio domínio e remetente não autenticado; limites por remetente e por dia; rota desligada por variável e protegida por token; o corpo do e-mail não é guardado.
- Testes realizados: 7 testes novos; suíte completa (783) e typecheck ok.
- Resultado da publicação: PR aberto, aguardando autorização. Migração 0126 não aplicada em produção.
- Pendências e próxima etapa: ativação pelo proprietário (apelido e webhook no Zoho, variáveis na Vercel, migração).

### 2026-12-23 — Claude Code — Regulamento interno dentro de Documentos institucionais
- Atividade: agrupar os dois documentos constitutivos da associação (estatuto social e regulamento interno) em uma pasta só, a pedido do proprietário.
- Arquivos modificados: `src/biblioteca/servico.ts`, `src/biblioteca/apresentacao.ts`, `app/admin/biblioteca/page.tsx`, `tests/biblioteca_pastas.test.ts`.
- Decisões técnicas: `regulamento_interno` sai de `PASTAS_BIBLIOTECA` e volta para as categorias legadas, que continuam aceitas pelo banco e mantêm rótulo em `apresentacao.ts`; assim o documento arquivado na categoria antiga não quebra. O arquivo foi reenviado e publicado em Documentos institucionais pela própria tela, e o registro antigo foi excluído (a versão ficou arquivada, com o histórico preservado).
- Testes realizados: `npm run typecheck` e `npm test` (721 passaram; as 3 falhas de backup são as conhecidas deste ambiente, por falta de `MEUNIER_CHAVE_BACKUP`).
- Resultado da publicação: autorizado pelo proprietário.
- Pendências e próxima etapa: dashboard de atenção na tela de início do Administrativo; faltam os regulamentos Academia e sala multiuso e Quadras de areia.

### 2026-12-23 — Claude Code — Financeiro em produção: módulo, carga e permissão de lançamento
- Atividade: com autorização do proprietário — migração 0121 aplicada; os 10 meses de 2026 carregados e publicados; módulo `financeiro` incluído na licença e habilitado; papel "Lançamento financeiro" criado e vinculado à conta da administração (adm@).
- Decisões técnicas: a carga conferiu o resumo dos 10 meses por md5 antes de gravar; cada publicação e a criação do papel ficaram na auditoria. Segregação mantida: a administração envia, a Diretoria publica. A gerência não tem conta na plataforma.
- Testes realizados: tela conferida em produção (menu, lista dos meses e portal do morador).
- Resultado da publicação: PRs #189 e #193 publicados; dados e permissões aplicados direto no banco de produção.
- Pendências e próxima etapa: carregar novembro de 2026 quando a administradora enviar; avaliar a proposta de plano de contas (separar custeio de investimento, ordinário de extraordinário e usar centro de custo).

### 2026-12-23 — Claude Code — Controle de frota
- Arquivos modificados: `app/admin/veiculos/page.tsx`, `src/painel/departamentos.ts`, `src/site/areas.ts`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
### 2026-12-23 — Claude Code — Envio mensal do demonstrativo (administração)
- Atividade: tela `/admin/financeiro` com envio do PDF da administradora, leitura automática dos totais, lista dos meses e publicação pela Diretoria.
- Arquivos modificados: `src/financeiro/extracao.ts`, `src/financeiro/importacao.ts`, `src/financeiro/nomes.ts`, `src/financeiro/servico.ts` (listarDemonstrativos), `app/admin/financeiro/*`, `src/painel/departamentos.ts`, `src/site/areas.ts`, `next.config.mjs`, `app/globals.css`, `app/tema-escuro.css`, `tests/financeiro_morador.test.ts`, `tests/titulos_iguais_menu.test.ts`, docs.
- Decisões técnicas: leitura com o PDF.js que já estava no projeto (`serverExternalPackages`, senão o worker não é encontrado em produção); do PDF saem só os totais, nunca os lançamentos; o mês que não fecha é recusado; nomes da administradora traduzidos em `nomes.ts`, e o que não estiver lá aparece como veio; itens que identificariam um funcionário entram somados.
- Testes realizados: `npm test` (723), `npm run typecheck`; os 15 PDFs reais da administradora foram lidos localmente e os 10 meses de 2026 bateram com o que está publicado; fluxo completo conferido no navegador (envio, rascunho, publicação e visão do morador).
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: habilitar o módulo `financeiro` da organização e definir qual conta recebe `financeiro.lancar` (hoje nenhuma conta ativa tem).
### 2026-12-23 — Claude Code — Aceitar PDF com quebras de linha antes do cabeçalho
- Atividade: 21 das 26 atas vindas do Sentinel foram recusadas com "Formato não aceito" porque começam com uma ou duas quebras de linha antes de `%PDF-`.
- Arquivos modificados: `src/servicos/servico.ts`, `tests/mudanca_documentos.test.ts`.
- Decisões técnicas: `tipoDocumentoReal` passa a pular espaço em branco (espaço, tabulação, CR e LF) antes do cabeçalho, dentro dos primeiros 1024 bytes, como admite a norma do PDF. Qualquer outro byte antes do cabeçalho continua recusado, para que um arquivo de outro formato não se passe por PDF. Vale também para os documentos de mudança enviados pelos moradores.
- Testes realizados: `npm run typecheck` e `npm test` (716 passaram; as 3 falhas de backup são as conhecidas deste ambiente, por falta de `MEUNIER_CHAVE_BACKUP`).
- Resultado da publicação: autorizado pelo proprietário.
- Pendências e próxima etapa: enviar as 21 atas restantes para a pasta Atas.

### 2026-12-23 — Claude Code — Prestação de contas e etiquetas em desenvolvimento
- Arquivos modificados: `src/site/atalhos_portal.ts`, `app/portal/financeiro/page.tsx`, `app/portal/unidade/page.tsx`, `src/site/layout-portal.tsx`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Atalhos em ícones na Minha unidade
- Atividade: grade de ícones no lugar da lista de seções; botão Aviso de saída virou atalho; "Documentos de obras" renomeado "Documentos da unidade" (mesmo conteúdo).
- Decisões técnicas: Boletos aparece como "Em breve" até a integração por API (regra 11); cada tela de destino confere as permissões no servidor.
- Arquivos modificados: `app/portal/unidade/page.tsx`, `app/globals.css`, `app/tema-escuro.css`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Agenda do mês no início do morador
- Atividade: componente compartilhado `AgendaMesConsulta` (somente consulta) com o visual da Agenda da administração, usado no início do morador.
- Arquivos modificados: `src/site/agenda-mes.tsx` (novo), `app/portal/page.tsx`.
- Decisões técnicas: reaproveita `listarAgenda` (exige agenda.ver), CSS e imagens da agenda oficial; a tela da administração segue com o código próprio (edição), a unificar depois.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
### 2026-12-23 — Claude Code — Pastas novas na biblioteca (Atas, Regulamento interno, Informações úteis)
- Atividade: abrir as três pastas que faltavam para migrar os documentos publicados no Sentinel (26 atas, 1 regulamento interno, 1 mapa) para a biblioteca do site.
- Arquivos modificados: `src/biblioteca/servico.ts`, `src/biblioteca/apresentacao.ts`, `app/admin/biblioteca/page.tsx`, `tests/biblioteca_pastas.test.ts`, `db/migrations/0122_biblioteca_pastas_atas.sql`.
- Decisões técnicas: `atas` e `regulamento_interno` já eram categorias aceitas e passaram a ser pastas da tela; `informacoes_uteis` é nova. Leitura liberada para morador e funcionários, como nas demais pastas públicas. Nenhuma categoria antiga foi removida do histórico.
- Testes realizados: `npm run typecheck` e `npm test` (715 passaram; as 3 falhas de backup são as conhecidas deste ambiente, por falta de `MEUNIER_CHAVE_BACKUP`).
- Resultado da publicação: aguardando autorização.
- Pendências e próxima etapa: aplicar a migração 0122 no banco e enviar os PDFs vindos do Sentinel para cada pasta.

### 2026-12-23 — Claude Code — Faixa do painel Evento alinhada
- Atividade: o botão de fechar aumentava a faixa (60 px contra 44 px); compactado. Cor do WhatsApp com seletor mais específico.
- Arquivos modificados: `app/admin/agenda/agenda-oficial.css`.
- Testes realizados: `npm test`, `npm run typecheck`; medido no site.
- Resultado da publicação: PR aberto.
### 2026-12-23 — Claude Code — Financeiro do morador (prestação de contas)
- Atividade: botão "Financeiro" no menu do morador e painel com saldo, receitas, despesas por grupo, contas e fundos e evolução mensal, a pedido do proprietário.
- Arquivos modificados: `db/migrations/0121_demonstrativos_financeiros.sql`, `src/financeiro/*`, `app/portal/financeiro/*`, `src/site/atalhos_portal.ts`, `src/site/layout-portal.tsx`, `app/globals.css`, `app/tema-escuro.css`, `tests/financeiro_morador.test.ts`, `tests/titulos_iguais_menu.test.ts`, docs.
- Decisões técnicas: leitura exige `portal.acessar` e devolve só meses publicados; registrar exige `financeiro.lancar` e publicar exige `financeiro.aprovar_fechamento`; mês que não fecha é recusado; itens que podem identificar uma pessoa (rescisão, pensão, exames) entram somados; os valores ficam só no banco, porque o repositório é público.
- Testes realizados: `npm test`, `npm run typecheck`; conferência visual local (celular, computador, tema escuro e movimento reduzido).
- Resultado da publicação: PR aberto. Aplicar a migração 0121 ANTES do merge.
- Pendências e próxima etapa: autorização para migração, carga dos meses e merge; tela da administração para enviar e publicar o demonstrativo de cada mês.

### 2026-12-23 — Claude Code — Painel Evento na agenda
- Arquivos modificados: `app/admin/agenda/page.tsx`, `app/admin/agenda/agenda-oficial.css`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Confirmação por e-mail opcional na vaga fixa
- Atividade: coluna `confirmacao_email` (padrão desligado) na vaga fixa; caixa no cadastro e chave por linha na lista; visitas futuras já criadas seguem a nova regra; auditoria `food_truck_vaga_fixa_confirmacao_email`.
- Arquivos modificados: `db/migrations/0120_vaga_fixa_confirmacao_email.sql`, `src/servicos/food_truck_vagas_fixas.ts`, `src/servicos/food_truck_automacao.ts`, `app/admin/food-truck/vagas-fixas/*`, `tests/food_truck_vagas_fixas.test.ts`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto; migração 0120 depende de autorização.
### 2026-12-23 — Claude Code — Lista do dia na altura do calendário
- Arquivos modificados: `app/admin/agenda/page.tsx`, `app/admin/agenda/agenda-oficial.css`.
- Decisões técnicas: `contain: size` faz o calendário definir a altura; fonte menor acima de 8 e de 12 eventos.
- Testes realizados: `npm test`, `npm run typecheck`; conferido no site com o estilo aplicado no navegador.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Confirmação por e-mail só para quem não é fixo
- Atividade: regra explícita na rotina de prazos: visitas de vaga fixa ficam fora do lembrete de confirmação e da falta automática; o fornecedor fixo cancela se não puder vir.
- Arquivos modificados: `src/servicos/food_truck_automacao.ts`, `tests/food_truck_vagas_fixas.test.ts`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Agendamento do Food Truck em largura total
- Atividade: retirado o limite de 1100 px da tela de agendamento.
- Arquivos modificados: `app/globals.css`, `app/tema-escuro.css`.
### 2026-12-23 — Claude Code — Desbloqueio pela redefinição de senha
- Atividade: caso de fornecedor que redefiniu a senha e seguia recusado por bloqueio de 15 min. A redefinição agora zera o bloqueio; o login informa conta bloqueada.
- Arquivos modificados: `src/identidade/servico.ts`, `src/identidade/redefinicao.ts`, `tests/redefinicao.test.ts`.
- Decisões técnicas: aviso de bloqueio aprovado pelo responsável, ciente de que indica a existência da conta.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Agenda em duas colunas iguais
- Atividade: retiradas as bolinhas e a legenda do calendário; calendário e lista com a mesma largura.
- Arquivos modificados: `app/admin/agenda/page.tsx`, `app/admin/agenda/agenda-oficial.css`.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.

### 2026-12-23 — Claude Code — Caixa em flash na agenda da administração e do restaurante
- Atividade: mesma caixa em flash do morador no topo de /admin/agenda e /portal/eventos.
- Arquivos modificados: `src/site/destaques-agenda.ts` (novo), `app/admin/agenda/page.tsx`, `app/portal/eventos/page.tsx`, docs/CHANGELOG.md.
- Decisões técnicas: reaproveita `DestaquesRotativos` e `listarAgenda`; só exibição.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: ficha do morador (dependentes, pets, documentos), depois vínculo à unidade.

### 2026-12-23 — Claude Code — Biblioteca com as 8 pastas aprovadas
- Atividade: novas categorias, leitura por perfil (internas só para funcionários), pastas sempre visíveis e estatuto movido.
- Arquivos modificados: `db/migrations/0119_biblioteca_pastas.sql`, `src/biblioteca/servico.ts` (`PASTAS_BIBLIOTECA`, `pastasLegiveis`), `src/biblioteca/apresentacao.ts`, `app/portal/documentos/page.tsx`, `app/portal/documentos/tipo/[categoria]/page.tsx`, `app/admin/biblioteca/page.tsx`, `app/admin/biblioteca/leitura/page.tsx`, docs/CHANGELOG.md.
- Decisões técnicas: categorias antigas continuam aceitas (histórico); leitura padrão: gerais para morador e funcionários, Comunicação interna e Guias só para diretoria, administrador, gerente, jurídico e obras (ajustável em Leitura por perfil); pasta não liberada responde 404.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto; aplicar a migração 0119 na produção antes do merge.
- Pendências e próxima etapa: ficha do morador (dependentes, pets, documentos), depois vínculo à unidade.

### 2026-12-23 — Claude Code — Layout da agenda em flash por categoria
- Atividade: marca à esquerda (food truck, restaurante, associação), título no meio e logo/arte à direita; correções na tela de detalhes.
- Arquivos modificados: `app/portal/destaques-rotativos.tsx` e `.css`, `app/portal/agenda/logo-restaurante/route.ts` (novo), `app/portal/agenda/evento/page.tsx` e `evento.css`, docs/CHANGELOG.md.
- Decisões técnicas: logo do restaurante = foto de perfil da conta com papel restaurante (rota exige agenda.ver; sem foto, ícone); logo do Golden Park do próprio site.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Detalhes do evento no portal do morador
- Atividade: tela de detalhes do evento a partir da agenda dinâmica e do quadro de agenda; "Meu perfil" fora do menu da foto do morador; regra 19 do CLAUDE.md ajustada; tela inicial do morador só com saudação e agenda dinâmica.
- Arquivos modificados: `app/portal/agenda/evento/page.tsx` e `evento.css` (novos), `src/servicos/food_truck_ficha.ts` (`fichaPublicaDaVisita`), `app/portal/page.tsx`, `src/painel/morador.ts`, `app/portal/destaques-rotativos.tsx`, `src/site/layout-portal.tsx`, `app/padrao-portal.css`, CLAUDE.md, docs/CHANGELOG.md.
- Decisões técnicas: dados da Agenda Oficial (`listarAgenda`, exige agenda.ver); do food truck só os campos públicos da publicação na agenda.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Ajustes da agenda no portal do morador
- Atividade: horário sem segundos na agenda dinâmica; quadro "Agenda da associação" lendo a Agenda Oficial; agenda dinâmica maior com logomarca do fornecedor e arte do evento; menu do morador reduzido (Início, Biblioteca, Meu perfil, Minha unidade, Ranking do tênis), sem busca no menu nem título "Menu" (`src/site/layout-portal.tsx`, `src/site/admin/estrutura-admin.tsx`); transição em flash e evento inteiro clicável para a agenda completa.
- Arquivos modificados: `app/portal/page.tsx`, `src/painel/morador.ts`, `app/portal/destaques-rotativos.tsx` e `.css`, docs/CHANGELOG.md.
- Decisões técnicas: usa `listarAgenda` (mesma fonte da administração); sem migração.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Aviso de saída dentro de Minha unidade
- Atividade: botão "Aviso de saída" na tela Minha unidade; item retirado do menu; quadro "Acesso rápido" retirado da tela inicial do morador; cabeçalho "Portal do morador" maior com busca (`/portal/busca`, `src/painel/busca_morador.ts`, `src/site/busca-portal.tsx`); agenda do morador ligada à Agenda Oficial (`listarAgenda`) e permissão agenda.ver para o papel morador (migração 0118, aplicar na produção antes do merge).
- Arquivos modificados: `src/site/atalhos_portal.ts`, `app/portal/unidade/page.tsx`, `app/portal/page.tsx`, `app/padrao-portal.css`, docs/CHANGELOG.md.
- Decisões técnicas: a tela /portal/saida e suas permissões não mudam.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Botão "Ranking do tênis" no menu do morador
- Atividade: item de menu para o aplicativo externo do ranking de tênis.
- Arquivos modificados: `src/site/layout-portal.tsx`, `src/site/admin/estrutura-admin.tsx`, `src/site/icones.tsx`, `src/site/areas.ts`, docs/CHANGELOG.md.
- Decisões técnicas: link externo em nova aba (`rel="noopener noreferrer"`); visível para quem acessa o portal do morador; ícone de bola de tênis.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Agenda dinâmica na tela inicial do morador
- Atividade: destaque rotativo com eventos do dia e comunicados publicados.
- Arquivos modificados: `app/portal/page.tsx`, `app/portal/destaques-rotativos.tsx` e `.css` (novos), docs/CHANGELOG.md.
- Decisões técnicas: reaproveita `compromissosDoDia` (exige agenda.ver; sem a permissão, só comunicados) e `listarPublicados` (portal.acessar); intercala evento e comunicado; sem dependência nova.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual com dados fictícios.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Fila de espera e cancelamentos empilhados
- Atividade: quadros do dia na agenda do Food Truck, um por linha; no dashboard, barra de categorias com % dentro da cor e nome embaixo, e texto do centro da rosca de reservas ajustado ao círculo.
- Arquivos modificados: `app/admin/food-truck/page.tsx`, `app/admin/food-truck/infograficos.tsx` e `.css`, docs/CHANGELOG.md.
- Decisões técnicas: só layout.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Dashboard do Food Truck em tela única
- Atividade: Panorama, Evolução e Desempenho reunidos em uma tela, com gráficos animados.
- Arquivos modificados: `app/admin/food-truck/page.tsx`, `app/admin/food-truck/infograficos.tsx` e `.css`, docs/CHANGELOG.md.
- Decisões técnicas: mesmas consultas e números; SVG/CSS próprios; filtro de período mantido (parâmetros evolucaoDe/evolucaoAte); links antigos com `detalhe=` abrem a tela única.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual com números fictícios.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Infográficos no dashboard do Food Truck
- Atividade: tela inicial da administração mais visual: tendência, barras de participação, roscas e anel.
- Arquivos modificados: `app/admin/food-truck/page.tsx`, `app/admin/food-truck/infograficos.tsx` e `.css` (novos), docs/CHANGELOG.md.
- Decisões técnicas: SVG puro (sem biblioteca); mesmos números e consultas já existentes; textos alternativos nos gráficos; cores do Design System e tema escuro.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual com números fictícios.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Ficha do fornecedor na administração no formato do portal
- Atividade: quadro "Cadastro" reorganizado na mesma ordem e com os mesmos títulos da ficha do fornecedor; dados exclusivos da administração em seguida.
- Arquivos modificados: `app/admin/food-truck/fornecedores/[usuarioId]/page.tsx`, `app/padrao-portal.css`, docs/CHANGELOG.md.
- Decisões técnicas: só exibição; endereço e documento continuam restritos a `food_truck.documentos`; sem horário próprio, mostra a faixa da Parametrização.
- Testes realizados: `npm test`, `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Lápis na foto do perfil em todos os perfis
- Atividade: o `EditorFotoPerfil` passa a usar o lápis sobre a foto em todas as telas (antes só no Food Truck).
- Arquivos modificados: `src/site/editor-foto-perfil.tsx`, `app/portal/food-truck/ficha/foto-food-truck.css`, páginas que importavam o CSS, docs/CHANGELOG.md.
- Decisões técnicas: o CSS do lápis é importado pelo próprio componente; `modoFoodTruck` só ajusta os textos. Ações e auditoria inalteradas.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Lápis na foto da ficha do fornecedor (administração)
- Atividade: botões de foto substituídos pelo lápis sobre a imagem, no mesmo padrão do portal do Food Truck.
- Arquivos modificados: `app/admin/food-truck/fornecedores/[usuarioId]/page.tsx`, docs/CHANGELOG.md.
- Decisões técnicas: reutiliza o modo `modoFoodTruck` do `EditorFotoPerfil` e o CSS existente; ações e auditoria inalteradas.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Nova regra de senha
- Atividade: senha com mínimo de 6 caracteres, com letras e números, em todos os perfis (decisão do proprietário).
- Arquivos modificados: `src/identidade/politica_senha.ts` (novo), `servico.ts`, `senha_temporaria.ts`, `redefinicao.ts`, `app/meu-perfil/acoes.ts`, telas de senha (meu perfil, ficha do Food Truck, redefinir, nova senha, cadastro), `tests/politica_senha.test.ts`, docs/CHANGELOG.md.
- Decisões técnicas: regra centralizada; senhas temporárias geradas sempre cumprem a regra; senhas atuais não são afetadas.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Complemento: botão de olho (mostrar/ocultar) em todos os campos de senha, componente `InputSenha`.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Fornecedor troca o próprio e-mail de acesso
- Atividade: troca do e-mail de login pela própria conta na ficha do Food Truck (a troca de senha já existia).
- Arquivos modificados: `src/identidade/servico.ts` (`trocarEmail`), `app/meu-perfil/acoes.ts` (`trocarEmailAcao`), `app/portal/food-truck/ficha/page.tsx`, `app/portal/food-truck/ficha/editar-ficha.tsx`, `app/entrar/page.tsx`, `tests/troca_email_propria_conta.test.ts`, docs/CHANGELOG.md.
- Decisões técnicas: exige a senha atual e confirmação do e-mail; recusa e-mail já usado; encerra sessões e redefinições pendentes; aviso ao e-mail anterior (falha no envio não desfaz a troca); auditoria `email_alterado` na mesma transação. Sem migração.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Cardápio do Food Truck por link ou PDF
- Atividade: anexo do cardápio em PDF na ficha do fornecedor, link público assinado e uso na Agenda Oficial.
- Arquivos modificados: `db/migrations/0117_cardapio_pdf_food_truck.sql`, `src/servicos/food_truck_cardapio.ts`, `src/servicos/food_truck_ficha.ts`, `src/servicos/food_truck_fornecedores.ts`, `app/cardapio/[token]/route.ts`, `app/portal/food-truck/acoes.ts`, `app/portal/food-truck/componentes.tsx`, `app/admin/food-truck/fornecedores/[usuarioId]/page.tsx`, `app/padrao-portal.css`, `tests/food_truck_cardapio_pdf.test.ts`, docs/CHANGELOG.md.
- Decisões técnicas: PDF validado pelo conteúdo, até 5 MB, não cifrado (conteúdo público); token HMAC sem validade que só abre o cardápio; PDF tem prioridade sobre o link na Agenda; auditoria registra anexo/remoção na mesma transação.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto; migração 0117 precisa ser aplicada na produção antes do deploy.
- Pendências e próxima etapa: autorização para a migração e a publicação.

### 2026-12-23 — Claude Code — Caixa "Excluir documento" da ficha do Food Truck
- Atividade: checkbox com tamanho normal, à esquerda e junto do texto.
- Arquivos modificados: `app/padrao-portal.css`, docs/CHANGELOG.md.
- Decisões técnicas: só CSS; comportamento de exclusão inalterado.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Mais tipos de comida no Food Truck
- Atividade: 20 novas opções em "Tipos de comida"; lista em ordem alfabética, "Outros" por último.
- Arquivos modificados: `src/servicos/food_truck_ficha.ts`, docs/CHANGELOG.md.
- Decisões técnicas: chaves existentes preservadas (seleções gravadas continuam válidas); sem migração de banco.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Vagas fixas: horário no lugar de "Padrão"
- Atividade: coluna Horário mostra a faixa da Parametrização quando a vaga não tem horário próprio.
- Arquivos modificados: `app/admin/food-truck/vagas-fixas/page.tsx`, docs/CHANGELOG.md.
- Decisões técnicas: lê `lerParametros` (sem valor fixo no código); dados não mudam.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Títulos das telas iguais aos botões do menu
- Atividade: título da página e da aba igualados ao nome do botão do menu em todos os perfis; nova regra 20 no CLAUDE.md.
- Arquivos modificados: páginas de agenda, biblioteca, estoque, usuários, reservas, projetos, unidades, posse e do portal do Food Truck (controle, agendamento, ficha); `src/site/layout-portal.tsx`; `tests/titulos_iguais_menu.test.ts`; CLAUDE.md; docs/CHANGELOG.md.
- Decisões técnicas: só textos de título; rotas, permissões e dados não mudam.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: nenhuma.

### 2026-12-23 — Claude Code — Calendário da Agenda Oficial mais legível
- Atividade: calendário do mês maior (quadro, números, bolinhas, contagens e legenda).
- Arquivos modificados: `app/admin/agenda/agenda-oficial.css`, docs/CHANGELOG.md.
- Decisões técnicas: só CSS da Agenda Oficial; mantém o padrão de cores.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: logos dos fornecedores (cadastro), não de layout.

### 2026-12-23 — Claude Code — Ajustes de layout (Agenda e menu lateral)
- Atividade: horários sem segundos na Agenda; "Sair" no rodapé do menu; menu lateral mais largo.
- Arquivos modificados: `app/admin/agenda/page.tsx`, `app/globals.css`, `app/padrao-portal.css`, `tests/menu_sair_lateral.test.ts`, docs/CHANGELOG.md.
- Decisões técnicas: formatação só na exibição (dados não mudam); estilos no CSS compartilhado.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: proposta visual (Canva) para revisão das telas, se aprovada.

### 2026-12-23 — Claude Code — Busca retirada do cabeçalho
- Atividade: a caixa de busca do cabeçalho sai, por enquanto, de todos os perfis logados.
- Arquivos modificados: `src/site/admin/estrutura-admin.tsx`, `tests/cabecalho_sem_busca.test.ts`, docs/CHANGELOG.md.
- Decisões técnicas: só o cabeçalho compartilhado (`EstruturaAdmin`) muda; `BuscaGlobal` e `BuscaFaq` ficam no código para reativar.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: reativar a busca quando aprovado.

### 2026-12-23 — Claude Code — "Sair" no menu lateral em todos os perfis
- Atividade: o botão "Sair" sai do menu da foto de perfil (cabeçalho) e passa a ser o último item do menu lateral em todos os perfis, como já era no Food Truck.
- Arquivos modificados: `src/site/admin/estrutura-admin.tsx`, `app/padrao-portal.css`, `tests/menu_sair_lateral.test.ts`, CLAUDE.md (regra 17), docs/CHANGELOG.md.
- Decisões técnicas: alteração no componente compartilhado `EstruturaAdmin`; "Meu perfil" continua no menu da conta (regra 19); sem "Meu perfil" (Administração), a conta do cabeçalho fica estática.
- Testes realizados: `npm test`, `npm run typecheck` e conferência visual com dados fictícios (computador e celular).
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: autorização do proprietário para publicar.

### 2026-12-23 — Claude Code — Endereço público correto na homologação
- Atividade: `MEUNIER_URL_PUBLICA` era lida em seis lugares, com o endereço da produção repetido como padrão; agora há um só módulo (`src/site/url_publica.ts`), que em pré-visualização usa VERCEL_URL.
- Arquivos modificados: `src/site/url_publica.ts` (novo), `src/servicos/email_visual.ts`, `src/servicos/email_lembrete.ts`, `src/servicos/food_truck_link_email.ts`, `src/servicos/food_truck_automacao.ts`, `app/servicos-online/acoes.ts`, `app/entrar/esqueci/acoes.ts`, `tests/url_publica.test.ts` (novo), docs.
- Decisões técnicas: resolver no código em vez de criar uma variável de Preview na Vercel, porque o endereço da pré-visualização muda a cada ramo. A variável de produção não foi tocada.
- Testes realizados: `npm test` (683 testes; as 3 falhas de backup já existiam neste ambiente) e `npx tsc --noEmit` sem erros.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: conferir um e-mail de teste disparado da pré-visualização.

### 2026-12-23 — Claude Code — Posse e aluguel na ficha da unidade
- Atividade: documento de posse e de aluguel passa a ser mostrado na ficha da unidade; item de menu renomeado para "Verificação de posse"; cartão "Posse para verificar" no Início da administração.
- Arquivos modificados: `src/servicos/posse.ts` (posseDaUnidade e contarPosseParaVerificar), `app/admin/unidades/[id]/page.tsx`, `app/admin/painel/page.tsx`, `src/painel/departamentos.ts`, `src/site/areas.ts`, `app/admin/page.tsx`, docs/CHANGELOG.md, docs/REGISTRO_ATIVIDADES.md.
- Decisões técnicas: a fila de verificação foi mantida porque a administradora precisa ver quem está esperando; a ficha da unidade mostra o histórico daquela unidade e leva à fila para decidir. Tudo exige `posse.verificar`, validado no servidor. Sem migração de banco.
- Testes realizados: `npm test` (679 testes; as 3 falhas de backup já existiam neste ambiente, por falta de MEUNIER_CHAVE_BACKUP) e `npx tsc --noEmit` sem erros.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: conferir na pré-visualização; avaliar se a verificação pode ser feita direto da ficha da unidade.

### 2026-12-23 — Claude Code — Homologação em funcionamento e correção da trava de produção
- Atividade: ação "Preparar homologação" executada com sucesso (#4 e #5); variáveis de Preview criadas na Vercel (DATABASE_URL, DATABASE_PLATAFORMA_URL, MEUNIER_CHAVE_CIFRA, MEUNIER_ORG_ID) e as de produção restringidas a Production; chave de cifra de homologação regerada e igualada entre GitHub e Vercel.
- Arquivos modificados: `.github/workflows/preparar-homologacao.yml`, docs/CHANGELOG.md, docs/HOMOLOGACAO.md, docs/REGISTRO_ATIVIDADES.md.
- Decisões técnicas: DATABASE_URL, MEUNIER_ORG_ID e MEUNIER_CHAVE_CIFRA estavam como "Production and Preview", ou seja, as pré-visualizações usavam o banco de produção; agora cada ambiente tem os seus valores. A trava da ação apontava para um endpoint inexistente e foi corrigida.
- Testes realizados: ação executada de ponta a ponta; organização de teste criada no ramo homologacao.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: conferir uma pré-visualização apontando para a homologação; avaliar MEUNIER_URL_PUBLICA, ainda compartilhada entre Production e Preview.

### 2026-12-23 — Claude Code — Correção dos dados fictícios de homologação
- Atividade: segredos de homologação cadastrados no GitHub pelo proprietário; a ação "Preparar homologação" rodou e falhou duas vezes (1ª: `Invalid URL`, por símbolo na senha de serviço; 2ª: `Sem permissão: unidades.dados`). Corrigido o script de dados fictícios.
- Arquivos modificados: `scripts/demo_sintetico.ts`, docs/CHANGELOG.md, docs/REGISTRO_ATIVIDADES.md.
- Decisões técnicas: a conta de demonstração recebe o papel `gestor_sistema` por inserção direta em `identidade.participacao_papeis` com o papel dono; nenhuma permissão dos papéis modelo foi alterada. Senhas de serviço devem usar só letras e números, por causa do endereço de conexão.
- Correção seguinte (execução #3): o vínculo do papel falhava com `null value in column "organizacao_id"`; o INSERT passa a gravar `organizacao_id`.
- Testes realizados: `npx tsc --noEmit` sem erros.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: rodar de novo a ação "Preparar homologação" e configurar as variáveis de Preview na Vercel.

### 2026-12-24 — Claude Code — Contabilidade própria (fase 1)
- Atividade: a associação passa a escriturar a própria contabilidade, em vez de depender do demonstrativo de caixa da contabilidade terceirizada.
- Arquivos modificados: `db/migrations/0124_contabilidade.sql`; novos `src/contabilidade/plano-contabil.ts`, `modelo.ts`, `conversao.ts` e `servico.ts`; novas telas `app/admin/contabilidade/page.tsx` e `acoes.ts`; `src/painel/departamentos.ts`; `app/globals.css` e `tema-escuro.css`; novos `tests/contabilidade_modelo.test.ts` e `contabilidade_banco.test.ts`; `docs/CHANGELOG.md`.
- Decisões técnicas: partida dobrada conferida em centavos antes de qualquer escrita; conta de agrupamento não recebe lançamento; competência encerrada não aceita lançamento novo; a conversão do demonstrativo entra uma vez por competência, garantida por índice único. O acesso é restrito por `contabilidade.ver`, que o papel de administrador padrão não tem, e `contabilidade.fechar` conflita com `contabilidade.lancar`.
- Testes realizados: suíte completa (767 passando, 6 pulados) e typecheck. Inclui conferência de que nem o administrador padrão enxerga a contabilidade e de que uma organização não vê a outra.
- Resultado da publicação: a publicar no main; migração ainda não aplicada em produção.
- Pendências e próxima etapa: aplicar a migração e conceder o papel ao diretor tesoureiro e ao tesoureiro adjunto; provisões, depreciação e captura das notas fiscais na fase 2.

### 2026-12-24 — Claude Code — Reclassificação financeira em produção
- Atividade: migração 0123 aplicada e tabelas de referência carregadas na organização Golden Park.
- Arquivos modificados: `src/financeiro/plano.ts` e `classificacao.ts` (de-para pelos nomes que o sistema grava, desempate pelo grupo, impostos sobre aplicações); `tests/financeiro_classificacao.test.ts`; `docs/PENDENCIAS.md`.
- Decisões técnicas: o de-para casa com o nome já traduzido pela importação, não com o do PDF. Rótulos que se repetem em grupos diferentes ("Quadras e campo", "Reparos prediais", "Outros encargos de pessoal") são desempatados por uma chave "grupo|conta", que tem prioridade sobre o nome sozinho.
- Testes realizados: suíte completa e typecheck. Em produção, os dez meses de 2026 classificam sem nenhuma conta pendente e os totais continuam idênticos aos dos demonstrativos.
- Resultado da publicação: publicado no main; migração e carga aplicadas em produção com autorização do proprietário.
- Pendências e próxima etapa: diretoria decidir recapeamento, construção/reforma e honorários de engenharia; fase 2 (centro de custo e origem na autorização da despesa).

### 2026-12-24 — Claude Code — Reclassificação financeira (fase 1, implementação)
- Atividade: implementação da fase 1 especificada em `docs/ESPEC_RECLASSIFICACAO_FINANCEIRA.md`.
- Arquivos modificados: `db/migrations/0123_classificacao_financeira.sql`; novos `src/financeiro/plano.ts`, `classificacao.ts` e `indicadores.ts`; `src/financeiro/servico.ts`; `app/portal/financeiro/page.tsx` e `painel-financeiro.tsx`; `app/admin/financeiro/page.tsx`; `app/globals.css` e `tema-escuro.css`; novos `tests/financeiro_classificacao.test.ts` e `financeiro_plano_banco.test.ts`; `docs/CHANGELOG.md`.
- Decisões técnicas: a classificação é derivada, calculada na leitura — o demonstrativo guardado continua sendo o da contabilidade, sem reprocessar nem migrar dados. Referência no repositório como estrutura, com carga para o banco, que passa a ser a fonte depois disso. Conta sem destino vai para "A classificar" e aparece como pendência. A soma classificada é conferida em centavos contra o demonstrativo original.
- Testes realizados: suíte completa (739 passando, 6 pulados) e typecheck. Os 15 meses reais foram conferidos fora do repositório: totais idênticos em centavos, nenhuma conta sem destino.
- Resultado da publicação: a publicar no main.
- Pendências e próxima etapa: carga das tabelas em produção; fase 2 (centro de custo e origem na autorização da despesa).

### 2026-12-24 — Claude Code — Especificação da reclassificação financeira (fase 1)
- Atividade: especificação para reclassificar o demonstrativo mensal dentro do MEUNIER, mantendo o plano de contas da Siscar inalterado. Base: revisão dos 15 relatórios mensais e proposta com 55 contas, 16 centros de custo e 6 origens de recurso.
- Arquivos modificados: novo `docs/ESPEC_RECLASSIFICACAO_FINANCEIRA.md`; `docs/PENDENCIAS.md`.
- Decisões técnicas: de-para das 157 contas atuais em tabela do banco; classificação na importação do PDF; conta não mapeada vira pendência, não erro silencioso; provisionamento como cálculo gerencial, sem alterar o caixa.
- Testes realizados: nenhum — documentação apenas.
- Resultado da publicação: proposta aprovada pelo proprietário em 24/12/2026; implementação da fase 1 autorizada.
- Pendências e próxima etapa: diretoria decidir a classificação de recapeamento, construção/reforma e honorários de engenharia.

### 2026-12-22 — Claude Code — Banco de homologação
- Atividade: ramo `homologacao` criado no Neon só com a estrutura (sem dados reais); apagados os ramos `teste-modalidade-food-truck-20261221` e `teste-reconciliacao-agenda-20261221` (cópias com dados reais), com autorização; ação manual "Preparar homologação".
- Arquivos modificados: `.github/workflows/preparar-homologacao.yml`, docs/HOMOLOGACAO.md, docs/PENDENCIAS.md, docs/CHANGELOG.md.
- Decisões técnicas: processamento mínimo (0,25) no ramo; a ação recusa o endpoint de produção e exige confirmação digitada; segredos só no GitHub (o proxy desta sessão não permite gravá-los, então o proprietário cadastra).
- Testes realizados: YAML validado; a ação não foi executada.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: segredos, rodar a ação, variáveis Preview na Vercel.

### 2026-12-24 — Claude Code — Receita unificada no painel da Tesouraria
- Atividade: o painel passa a tratar taxa associativa e verba de investimento como uma arrecadação só.
- Arquivos modificados: `src/financeiro/painel-tesouraria.ts`, `app/admin/tesouraria/page.tsx`, `tests/painel_tesouraria.test.ts`, `docs/CHANGELOG.md`.
- Decisões técnicas: decisão do diretor tesoureiro, registrada aqui porque muda o sentido do indicador principal. A verba de investimento já vinha cobrindo custeio, então somá-la à taxa descreve o que acontece, em vez de manter duas etiquetas para o mesmo dinheiro. O fundo de reserva segue separado (estatuto art. 48) e a taxa extraordinária também. A cobertura de 2026 vai de 92,8% para 102,9% sobre o realizado; sobre o custeio recorrente, sem o processo judicial de fevereiro, dá 105,2%. A tela declara que é leitura de gestão: a prestação de contas oficial continua sendo a da administradora, cujo plano de contas é padrão para os condomínios que ela atende, enquanto o nosso é específico do Golden Park.
- Testes realizados: suíte completa (796 testes, 6 pulados, 155 arquivos) e typecheck.
- Pendências e próxima etapa: marcar itens não recorrentes na classificação, para o painel separar o que se repete do que não se repete sem depender de leitura humana.

### 2026-12-24 — Claude Code — Painel da Tesouraria
- Atividade: tela de decisão da tesouraria, com os indicadores de cobertura da taxa sobre o custeio.
- Arquivos modificados: `src/financeiro/painel-tesouraria.ts` (novo), `app/admin/tesouraria/page.tsx` (novo), `src/site/valor-animado.tsx` (novo), `tests/painel_tesouraria.test.ts` (novo), `src/site/infograficos.tsx` e `.css` (movidos de `app/admin/food-truck/`), `src/cadastro/servico.ts` (`contarUnidades`), `src/painel/departamentos.ts`, `app/globals.css`, `app/tema-escuro.css`.
- Decisões técnicas: os infográficos do Food Truck viraram componentes compartilhados, em vez de uma segunda família de gráficos; a eles foram somados colunas comparadas, medidor de cobertura e escala ajustada na tendência. A contagem em dinheiro usa um componente cliente mínimo, porque o truque de CSS dos números inteiros não formata moeda em português; respeita prefers-reduced-motion. O indicador por unidade divide pelas unidades cadastradas e a tela diz qual número usou.
- Testes realizados: suíte completa (789 testes, 6 pulados, 154 arquivos) e typecheck. Conferência visual da tela com dados fictícios.
- Pendências e próxima etapa: inadimplência, meses de reserva e previsto contra realizado, que dependem do orçamento de 2027 no sistema; refinar o divisor para unidades pagantes.

### 2026-12-24 — Claude Code — Escrituração de 2026 e correção do conversor
- Atividade: escrituração das dez competências de 2026 em produção e correção do mapa de receitas do conversor.
- Arquivos modificados: `src/contabilidade/conversao.ts`, `tests/contabilidade_modelo.test.ts`, `docs/CHANGELOG.md`.
- Decisões técnicas: nove receitas presentes em todo demonstrativo real não estavam no mapa `RECEITA` e caíam fora da escrituração, fazendo o movimento de caixa divergir do resultado do mês (R$ 342,59 em outubro). Mapeadas conforme a natureza: honorários repassados baixam a mesma obrigação da contrapartida; juros recebidos são de conta bancária, porque juros de mora vêm em linha própria; recuperações viram ressarcimento de terceiros; tags e análise de projetos seguem as taxas de serviço ao associado; arrecadação para eventos e créditos diversos entram como eventuais, não como captação com restrição, por não terem destinação aprovada em assembleia. A competência de outubro, escriturada pela tela antes da correção, foi refeita, com o motivo registrado em auditoria.
- Testes realizados: suíte completa (777 testes, 6 pulados, 153 arquivos) e typecheck. Conferência em produção: o movimento de caixa contábil bate ao centavo com o resultado dos dez demonstrativos; acumulado de R$ 633.645,89.
- Pendências e próxima etapa: dashboard da tesouraria; novembro e dezembro quando a administradora enviar.

### 2026-12-24 — Claude Code — Acesso por mandato e publicação da contabilidade
- Atividade: vigência de mandato nos papéis (migração 0125) e carga da contabilidade própria em produção.
- Arquivos modificados: `db/migrations/0125_mandatos.sql` (novo), `src/autorizacao/permissoes.ts`, `src/identidade/participacoes.ts`, `src/painel/processo.ts`, `src/identidade/gestao_usuarios.ts`, `tests/mandatos.test.ts` (novo), `docs/CHANGELOG.md`.
- Decisões técnicas: a vigência vive em `identidade.participacao_papeis` (`vigente_de`, `vigente_ate`), e toda checagem de acesso lê da view `identidade.participacao_papeis_vigentes`, para que código novo não esqueça o prazo. A trigger de segregação de funções passou a comparar apenas papéis com períodos que se sobrepõem. Encerrar mandato é atualizar a data de fim, nunca apagar o vínculo.
- Testes realizados: suíte completa (776 testes, 6 pulados, 153 arquivos) e typecheck, com as migrações reaplicadas do zero.
- Pendências e próxima etapa: tela de gestão de mandatos; acesso do tesoureiro adjunto, pendente da confirmação do nome e do e-mail.

### 2026-12-22 — Claude Code — Estrutura de colaboração ChatGPT + Claude Code
- Atividade: criação dos documentos de colaboração e das regras comuns para as IAs.
- Arquivos modificados: AGENTS.md, CLAUDE.md, README.md, ROADMAP.md; `ARQUITETURA.md` e `CHANGELOG.md` movidos para `docs/` (a raiz guarda um aviso); novos `docs/REGRAS_DE_NEGOCIO.md`, `STATUS_PROJETO.md`, `HOMOLOGACAO.md`, `PENDENCIAS.md`, `REGISTRO_ATIVIDADES.md`, `INTEGRACAO_OPENAI.md`.
- Decisões técnicas: GitHub como fonte única; um ramo por atividade com prefixo do agente; merge só com autorização; nenhum código ou regra de negócio alterado.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR #149 publicado em 22/12/2026 com autorização. Proprietário escolheu a opção A (sem integração paga com a OpenAI).
- Pendências e próxima etapa: banco de homologação separado.

### 2026-12-17 — Claude Code — Food Truck e Agenda Oficial
- Atividade: confirmar agendamento direto no dia (PR #24); vínculo de eventos antigos pelo telefone (PR #25).
- Testes realizados: suíte completa e typecheck. Resultado: publicados, deploy ok.

### 2026-12-24 — Agenda do painel e primeira fase dos documentos fiscais
Agenda: o relato era que a tela do gestor não atualizava com o Google. Conferido pelo
conector: o calendário configurado no código é o "Agenda oficial Golden Park", ele existe,
tem eventos e foi atualizado hoje; a chamada usa `singleEvents`. Ou seja, o código está
certo e o que falha é o acesso da conta de serviço no servidor — que o `catch` escondia.
A tela agora avisa, o que transforma a falha invisível em diagnóstico.

Documentos fiscais: leitura validada contra sete anexos reais da caixa da administração
(dois XML, dois boletos, três PDFs de nota), de sete fornecedores diferentes. Os sete
foram lidos sem pendência e os valores conferem com o papel, inclusive os dois boletos,
cujo valor e vencimento saíram da linha digitável.

### 2026-12-24 — Leitura de caixa
Veio de uma constatação no fluxo de caixa de 2026 da administradora: a associação gerou
R$ 204.857 de caixa de janeiro a setembro e consumiu R$ 476.701 no último trimestre,
fechando o ano com a conta corrente negativa. Nada disso aparecia no sistema, que só lia
competência. A diferença não é erro de nenhuma das duas: parcelas entram inteiras na
competência e saem do caixa aos poucos, e o 13º é provisionado o ano todo e sai de uma vez.
A tela agora explica isso em uma frase, para ninguém comparar os dois números achando que
um está errado.

### 2026-12-24 — Nomes das receitas
A troca pedida esbarrou num conflito: "receita extraordinária" já existia no código,
significando a taxa extraordinária das obras. Em vez de empilhar dois sentidos no mesmo
termo, cada coisa passou a ter o nome do que é — aporte para a contribuição de assembleia,
receita extraordinária para o que entra sem estar previsto. Como nove demonstrativos já
gravados trazem o nome antigo dentro do JSON, a leitura reconhece os dois, com teste que
trava esse comportamento.

Um teste do limpador de folha tinha sido escrito com o nome real de quem recebe pensão
alimentícia, copiado do relatório da administradora. Nome de pessoa não entra no
repositório, nem em teste: trocado por fictício antes de qualquer publicação.

### 2026-12-24 — Captura das notas por e-mail
O cuidado que deu trabalho foi o PDF. O leitor depende do alinhamento das colunas, e o
extrator do servidor entrega só as palavras com coordenadas. A remontagem do layout foi
validada comparando os campos extraídos dos cinco PDFs da amostra com a leitura de
referência: os cinco batem. Duas diferenças apareceram no caminho e foram corrigidas na
leitura, não na remontagem — a limpeza da chave da NF-e levava junto o CNPJ seguinte, e o
CNPJ colado ao texto vizinho deixava de ser reconhecido.

## 24/12/2026 — Radar financeiro no layout de painel

A tela da tesouraria passou a usar o layout de painel aprovado: cabeçalho com período e
unidades, faixa de indicadores, painéis em grade e as tabelas ao pé. O desenho foi
aprovado a partir de um protótipo montado com os dados reais de produção — os dez
demonstrativos de 2026 rodados pelo próprio `montarPainel`, cujos números conferem com a
tela ao centavo.

A superfície escura está registrada no DESIGN_SYSTEM, seção 17, como variante autorizada
desta tela só. Os estilos ficam em `src/site/radar.css`, atrás de tokens `--rf-*`; os
infográficos compartilhados continuam os mesmos, porque leem `--ig-*`, que dentro de `.rf`
recebem a versão escura.

Um defeito apareceu ao conferir a tela montada: a coluna "Resultado" mostrava dez meses
negativos sob um total positivo. O mês vinha de `calcularIndicadores`, que compara só a
taxa com o custeio, enquanto o período compara taxa mais investimento — duas definições
com o mesmo nome. A cobertura do mês, ao lado, já usava a base ampla, então a linha se
contradizia: 101,4% de cobertura com resultado negativo. O painel passou a expor
`sobraUnificada` por mês, na mesma base da cobertura, com dois testes: um de que a sobra
do mês fecha com a cobertura dele, outro de que os meses somam o período.

Nada foi perdido da tela anterior: as duas tabelas, as notas de rodapé e o aviso de
permissão continuam, no visual novo.

Na sequência, duas correções de leitura no painel. As colunas por unidade estavam na
ordem errada: mostravam primeiro o que a unidade custa e depois o que ela paga, quando a
conta se lê ao contrário — entra, sai, sobra. Inverteram-se, e a diferença ganhou um traço
no vão que a ancora às duas barras; a diferença é pequena demais (2,8%) para se ver na
altura delas, então quem a diz é o número.

O cabeçalho ganhou seletor de período. O recorte viaja na query, e não em estado de
cliente, para sobreviver ao recarregar e poder ser mandado por link a outra pessoa. Com
uma competência escolhida, vários textos mudam: "no período" e "por mês" passariam a
dizer o mesmo número com dois nomes, a linha de total repetiria a única linha da tabela,
e melhor e pior mês não diriam nada. O caixa continua sendo do ano inteiro, e o painel
passa a declarar isso. `escolherRecorte` saiu para o módulo do painel com três testes,
entre eles o do link guardado de um mês que saiu do ar.

O painel "de onde vem o dinheiro" não mostrava o aporte. O cálculo das receitas
extraordinárias já o subtrai, por ele pertencer ao projeto que a assembleia aprovou, mas
o exercício não o expunha e a tela não tinha a linha: R$ 514.799,60 arrecadados em 2026
não apareciam em lugar nenhum. O exercício passou a expor `aporte`, e o teste que
protege isso não é sobre a linha, e sim sobre a conta — as quatro origens têm de somar a
receita do demonstrativo. É o teste que pega o próximo buraco do mesmo tipo.

## 24/12/2026 — O boleto da unidade

O usuário estranhou os R$ 771,05 do cartão "por unidade" contra os R$ 849,06 do boleto dele, e
mandou a ficha da unidade G2-04. Ela resolveu a dúvida e abriu outra coisa.

Dividindo cada receita do demonstrativo de outubro pela verba correspondente do boleto, as
quatro contas dão exatamente 613,000 — taxa, fundo de reserva, investimento e o aporte das
quadras. O desconto concedido dividido pelo desconto do boleto dá exatamente 581,000. Quatro
verbas independentes concordando ao centavo não é coincidência: prova que a taxa é uniforme e
que o número de pagantes é derivável sem cadastrar pagamento nenhum.

Daí saem 42 unidades que não pagaram em outubro (6,4%) e 581 das 613 pagantes dentro do prazo
(94,8%). O desconto de 10% incide sobre taxa, fundo de reserva e investimento (R$ 887,38), não
sobre o aporte: por isso R$ 88,73 e não R$ 84,91.

Os R$ 771,05 não eram erro: são média de arrecadação, e caem entre os R$ 764,15 de quem paga
pontual e os R$ 849,06 de quem atrasa, puxados para cima pelos atrasados de meses anteriores.
O problema é que não correspondem a boleto nenhum, e ninguém reconhece o próprio pagamento ali.

O cálculo foi escrito para desconfiar de si mesmo: mede a divergência entre as verbas em vez de
supô-las concordes, usa mediana para uma verba errada não arrastar o resultado, ignora verba que
não cobra nada no mês (dividir por zero não diria nada) e devolve null quando não há o que
dividir, porque zero pagantes seria lido como "ninguém pagou". A tela avisa quando as verbas
discordam.

Uma ressalva registrada: a ficha é do boleto com vencimento em 20/12/2026, que vem acompanhado
da prestação de contas de outubro. Os valores batem com outubro ao centavo nas quatro verbas, o
que mostra que não houve reajuste entre um mês e outro — mas só outubro está cadastrado. Os
demais meses precisam das fichas correspondentes, e a tela de cadastro ainda não existe: o
registro de outubro foi feito direto no banco.

Para o gráfico da inadimplência faltavam os boletos dos outros meses. O usuário lembrou que
eles estão no Gmail dele; a ficha de março (1663182) trouxe taxa 734,07, fundo de reserva
36,70, investimento 79,13, recuperação das represas 71,53 e desconto 84,99. Esses valores
dividem exato as receitas de janeiro a abril — 613, 603, 604 e 598 pagantes — e os de outubro
dividem exato as de maio a outubro. Houve reajuste entre abril e maio, de 734,07 para 766,44
(+4,41%), e o aporte mudou de objeto: as represas encerraram em março (parcela 12/12), abril
ficou sem aporte nenhum, e a expansão das quadras começou em maio. As dez competências estão
cadastradas.

A inadimplência de 2026 fica entre 6,3% (junho) e 8,7% (abril), com média de 7,2%. A
pontualidade entre os pagantes vai de 91,6% a 95,6%.

Dois defeitos apareceram na conferência visual do gráfico. Um era do HTML de teste, não do
componente: um replace que corrompia o atributo y1 e transformava as linhas de grade em
diagonais — vale registrar porque custou tempo e quase virou correção no lugar errado. O outro
era real: o rótulo da linha de média levava duas classes, e a do eixo, mais específica,
centralizava o texto em x=largura, jogando metade dele para fora do SVG.

## 25/12/2026 — Captura por e-mail

O usuário pediu as três automações de e-mail e, no meio do caminho, corrigiu o rumo duas
vezes: as notas que chegam na caixa da administração são repassadas à Siscar, e as fichas e
boletos virão pela API da administradora mais adiante. O leitor da ficha já estava escrito e
conferido contra três PDFs reais (março, maio e dezembro, com o aporte mudando de nome entre
eles), então ficou commitado — serve se a API não cobrir, e custou pouco.

O trabalho foi para o repasse. A captura varre agora também os enviados, filtrando pelo
domínio da administradora, e marca `repassado_em` quando reencontra o mesmo arquivo ali. O
COALESCE no ON CONFLICT está na ordem certa de propósito: a mesma nota passa pela entrada e
pelos enviados, e uma releitura da entrada não pode apagar o repasse já registrado.

A comparação de destinatário é por domínio inteiro, com teste para os casos que enganam um
`includes`: `@siscarcondominios.com.br.golpe.com` e `@falsosiscarcondominios.com.br`.

Os testes do boleto foram reescritos com valores inventados. Estavam com os números reais de
outubro, o que contraria a regra do projeto; os números reais seguem nos documentos e na
observação de cada competência.

A tabela aparecia recortada no celular, com o texto cortado no meio da palavra. A causa não
estava na tabela: o complemento do título usava `float: right`, e um elemento com
`overflow: auto` cria um contexto de formatação, que por definição encolhe para não se
sobrepor a um float. Numa tela de 390px o complemento ocupava quase a linha inteira e sobravam
vinte pixels de largura para a rolagem. Medido antes e depois: 20px contra 302px. O título
passou a usar flex.

Vale guardar o método: em vez de teorizar sobre o CSS, reproduzi a tela na largura do
aparelho e medi a cadeia de elementos até achar onde a largura sumia. A causa estava dois
níveis acima do sintoma.

As contas dentro de cada grupo viraram barras também, medidas contra a maior conta do grupo —
dentro de "Pessoal", o que se compara são as contas entre si, não cada uma com o custeio
inteiro. Conta com um lançamento só, de mesmo nome, fica sem seta: abrir mostraria a mesma
linha outra vez.

A inadimplência ficou dourada em qualquer valor, como o usuário pediu e justificou: zero é o
único valor bom, e com 655 unidades isso não acontece. Azul ali diria que está tudo bem.

O consumo ganhou a mesma convenção do resultado: azul abaixo de 100%, vermelho acima,
neutro em 100 exato. Antes só o estouro tinha cor, então um mês bom ficava visualmente igual
a um mês sem informação. A função é separada da do resultado de propósito — o consumo se lê
ao contrário, e juntar as duas numa só esconderia essa inversão atrás de um parâmetro.

O gestor do sistema ganhou tela própria: grade com os dezenove módulos, sem barra lateral,
"Sair" no cabeçalho e a logomarca voltando para a grade. As duas decisões que mudavam o
trabalho — substituir a Visão geral e tirar a lateral de todas as telas, não só da inicial —
foram perguntadas antes, porque refazer sairia caro.

O teste da regra 17 falhou na hora certa: ele exigia exatamente uma ocorrência de `sairAcao`,
e agora há duas. Em vez de afrouxá-lo, foi reescrito em dois — um que mantém Sair como último
item do lateral e fora do menu da conta, outro que exige que o segundo só exista dentro do
bloco sem lateral. A regra no CLAUDE.md passou a registrar a exceção.

O usuário encontrou "receita acessória" no balancete. O nome tinha sido trocado nas telas da
tesouraria em 24/12, mas sobrou na conta sintética 4.1.2 do plano contábil — e era de lá que
o balancete tirava o rótulo. Renomeada no código e em produção, com migração para as demais
organizações.

O teste não verifica a conta: varre src e app inteiros atrás de "receita acessória". O nome
antigo é o do plano padrão da administradora, e ele volta por cópia, não por decisão — um
teste que olhasse só a conta 4.1.2 não pegaria a próxima tela que o trouxesse de volta.

## 25/12 — Agenda do morador e dashboard do Food Truck

O cartão "Hoje" do dashboard mostrava uma visita cancelada da Trattoria: a consulta juntava o arquivo do Google, que tinha o registro desativado, e não olhava o estado da visita. Agora o dashboard usa só o que o morador vê na agenda: visitas do sistema e eventos da associação. Para o morador, cada visita aparece com a situação (Confirmado, Cancelado, Faltou ou A confirmar). O menu lateral da administração ficou com Agenda e Food Truck, por pedido do gestor. A tela de financeiro continua protegida por permissão, e o teste que exigia o item no menu foi atualizado.

## 25/12 — Gráficos de rosca da Central do Food

No celular a legenda ao lado da rosca ficava com uns 20 px de largura, e nomes como "Confirmadas"
desciam letra por letra. A primeira tentativa foi pôr a legenda em cartões abaixo da rosca; resolveu
a largura, mas ainda separava a cor do valor que ela representa. A versão publicada segue o modelo de
relatório que o gestor indicou: os rótulos ficam fora do desenho, cada um ligado à sua fatia por uma
linha, com nome em cima e quantidade e percentual embaixo. Os rótulos que caem na mesma altura são
afastados por cálculo, e cada rótulo continua levando à lista filtrada. Fatia com valor zero não tem
onde apontar na rosca, então vai numa linha de texto abaixo do gráfico, para o número não sumir.

## 25/12 — Evolução e desempenho: barras e filtro de período

As barras de "Agendamentos por mês" mostravam 87 e 108 com a mesma altura. A altura em porcentagem
era calculada contra a coluna, e uma regra posterior tinha trocado a altura fixa do gráfico por
altura automática: sem altura definida, a porcentagem não resolve e as barras encostavam todas no
topo. A medição no navegador confirmou: 108 dava 184 px e 87 dava 177 px. A barra agora fica dentro
de uma área própria (linha 1fr da grade da coluna), que tem altura definida; medido de novo, 108 dá
200 px e 87 dá 161 px, que é a proporção certa.

Os 12 meses não cabiam em 324 px e o gráfico rolava de lado. Reduzindo o vão entre colunas e tirando
o ano do rótulo em painel estreito, os 12 passam a caber sem rolagem. O período continua no topo da
seção, então o ano não se perde.

No filtro, os campos "De" e "Até" tinham largura do conteúdo, ficavam de tamanhos diferentes e o
botão Filtrar montava por cima do segundo. Os dois passam a dividir a linha em partes iguais, com
limite de largura para não esticar no computador.

## 25/12 — Espaço entre os campos do filtro de período

Com 8 px entre eles e as bordas arredondadas, os campos "De" e "Até" se liam como uma caixa só
dividida ao meio. O espaço foi para 16 px. Só aumentar o vão fazia os campos encolherem e cortarem
"dezembro de 2026", então a largura mínima subiu junto, e abaixo de 380 px de tela cada campo passa
a ocupar a sua linha, os dois do mesmo tamanho. Conferido em 320, 375, 390, 430, 768 e 1200 px: em
todas as larguras os dois campos têm o mesmo tamanho e 16 px de vão quando ficam lado a lado.

## 25/12 — Regras de uso do Food Truck

Nova tela no menu do fornecedor. O objetivo é prático: quando os Food Trucks entrarem no sistema,
as mesmas perguntas vão chegar à Administração dezenas de vezes, e ter tudo escrito permite
responder com um link em vez de repetir a explicação.

A tela não é um regulamento jurídico; é uma aula. Cada regra vem com uma caixa "Por que é assim",
porque regra sem motivo é obedecida de má vontade e contestada na primeira falta. As explicações
visuais são feitas em HTML e CSS, não em imagem: o caminho do cadastro à visita em seis etapas, as
vagas do dia por categoria, a semana de domingo a sábado com o dia ocupado, a linha do tempo do dia
da visita e o quadro que contrasta cancelar com não confirmar. Em HTML elas respondem ao tamanho da
tela, funcionam no tema escuro e são lidas por leitor de tela, o que uma imagem não faz.

O ponto mais importante da página é essa diferença entre cancelar e não confirmar: cancelar não gera
falta, não conta na semana e chama a fila de espera; não confirmar vira falta automática e não chama
ninguém. É o que mais vai gerar reclamação, e está em três lugares da tela.

Os números saem da Parametrização da organização, nunca escritos à mão. Regra divulgada que diverge
da regra aplicada é pior do que regra nenhuma: o fornecedor seguiria a tela, levaria uma falta e
teria razão. Em produção a hora limite é 17h, e é isso que a tela mostra. O valor padrão do código
(16h) só vale para organização que nunca salvou parâmetros, e ficou comentado como tal.

O conteúdo ficou em `conteudo.tsx`, separado da página, para poder ser renderizado e conferido sem
sessão nem banco. Foi assim que as telas desta entrega foram verificadas.

## 25/12 — Filtro de período e botões da Central do Food

Os campos "De" e "Até" continuavam encostados. O flex dava larguras diferentes conforme o conteúdo
e, quando eu aumentava o vão, um dos campos descia de linha em tela estreita. Troquei por uma grade
de duas colunas iguais: largura idêntica, 16 px de vão e sempre na mesma linha, medido em 320, 390,
430, 768 e 1200 px. Os botões "Consultar agendamentos" e "Gerenciar fornecedores" passaram a dividir
a linha em duas colunas iguais, com altura menor.

## 25/12 — Filtro de período, botões e seções retráteis

O botão Filtrar foi para a mesma linha dos campos, os três com 36 px e alinhados pelo topo e pela
base. Para os três caberem, os campos ficaram mais estreitos, e aí "dezembro de 2026" passou a ser
cortado. Em vez de chutar, medi o texto no navegador contra o espaço interno do campo: com a fonte
anterior faltava 1 px em 390 px de tela. Reduzindo a fonte, a sobra lateral e escondendo o ícone do
calendário no celular (onde o toque no campo já abre o seletor), o mês por extenso cabe de 360 px
para cima. Abaixo disso o botão desce de linha, senão o texto seria cortado de novo.

Nas Regras de uso, os treze títulos quebravam em duas linhas e dobravam a altura da faixa.
Encurtei os textos ("1. O caminho completo, do cadastro à visita" virou "1. Do cadastro à visita")
e apertei a faixa só nessa tela; medido, cabem em uma linha em 360, 390 e 430 px.

Em seguida as seções viraram `<details>`, todas fechadas. Com as treze abertas a pessoa rolava
muito para achar a dúvida dela; fechadas, a tela inteira cabe em uma olhada e funciona como índice,
que é como o fornecedor vai usar a página depois da primeira leitura. O conteúdo não mudou, só
deixou de estar todo visível de uma vez.

## 25/12 — Avaliações do Food Truck

A tela de Avaliações existia no menu do fornecedor avisando que a funcionalidade não estava
disponível. Agora ela funciona, nas duas pontas.

A decisão que organiza o resto é que a nota pertence à visita, não ao fornecedor. Só avalia quem
tinha o Food Truck no condomínio naquela noite, e uma vez por visita — a chave primária é
(organização, visita, morador). É o que impede uma média montada por quem nunca comprou nada, e é
mais forte do que qualquer verificação na tela, porque está no banco.

Só visita realizada entra. Visita cancelada ou com falta não tem o que avaliar, e deixar avaliar
uma falta transformaria a nota em punição por ausência, que já tem o mecanismo dela (bloqueio por
faltas). A própria consulta de inserção filtra estado e data, de modo que a regra não depende de a
tela ter escondido o botão.

A média é desenhada com meia estrela porque foi o pedido: 4,5 são quatro cheias e a quinta pela
metade. A meia estrela é um gradiente que corta a mesma silhueta ao meio, não duas imagens
sobrepostas — assim a estrela parcial tem exatamente o contorno das outras. O arredondamento é para
a meia mais próxima, e não para o inteiro, senão o desenho e o número ao lado discordariam.

O morador avalia dentro da agenda do portal, onde já vê quem veio e quando, em vez de em uma tela
separada que ele precisaria lembrar de abrir. Reenviar corrige a nota em vez de criar uma segunda.

Moderação é esconder, nunca apagar: a Administração tira da tela um comentário ofensivo, fica
registrado quem tirou, e a nota continua contando na média. Apagar a nota junto com o texto daria
à moderação o poder de mexer na média, que é outra coisa.

O nome do morador aparece só pelo primeiro nome na tela do fornecedor: identifica o suficiente para
o comentário fazer sentido, sem entregar o nome completo de um morador a um fornecedor externo.

## 25/12 — A ciência das regras saiu do cadastro e foi para o agendamento

Antes o fornecedor aceitava o regulamento uma vez, ao criar a ficha, e nunca mais. Isso tem dois
furos: o regulamento muda e o aceite antigo continua valendo, e quem marca uma data meses depois
não releu nada. Agora a ficha é só preenchimento e aprovação, e a confirmação de ciência é marcada
a cada agendamento — é a data concreta que está sendo assumida, então é ali que a confirmação
pertence. A caixa já existia na tela de agendamento; o que mudou foi ela passar a gravar a data do
aceite na ficha, que é o que a Administração consulta e o que resolve o aviso de versão nova.

## 25/12 — Linguagem de condomínio horizontal

As Regras de uso diziam que o morador "desce de casa". O Golden Park é uma associação de moradores
horizontal: as pessoas moram em casas, não em apartamentos, e "descer" é vocabulário de prédio.
Troquei por "sai de casa" e "vem até a praça", e registrei a regra no CLAUDE.md para não voltar.
A estrutura de dados continua aceitando apartamento, torre e andar, porque a plataforma atende
também condomínios verticais; o que mudou é o texto do Golden Park.

## 25/12 — Minhas avaliações, régua da categoria e Regras de uso no Administrativo

O botão virou "Minhas avaliações", e o título da tela acompanhou, porque a regra 20 pede que os
dois sejam iguais.

Abaixo da nota entrou a média dos Food Trucks da mesma categoria. Uma nota sozinha não informa: 4,2
parece bom até se descobrir que a categoria inteira está em 4,7. A média inclui o próprio
fornecedor, de propósito — é a média da categoria a que ele pertence, não a dos concorrentes. Se
excluísse ele, dois fornecedores veriam "médias da categoria" diferentes para a mesma categoria, e
o número deixaria de ser uma régua.

No Administrativo, as Regras de uso são a mesma página do fornecedor, importada, e não uma segunda
cópia do texto. Duas cópias divergem na primeira correção, e aí a Administração estaria conferindo
algo diferente do que o fornecedor lê. Os números continuam vindo da Parametrização, então mudar um
parâmetro muda as duas telas de uma vez.

Os três botões do "Meu perfil" ficaram em colunas automáticas: elas acompanham quantos botões estão
visíveis, que muda conforme o que está aberto. No celular a fonte encolhe em vez de um botão descer
sozinho para a linha de baixo, e "e-mail" ganhou hífen não separável para não quebrar como "e-/mail".

## 2026-12-25 — Mapa de gestão do Golden Park

Pedido: "Agora cria o mapa de gestão do Golden Park", a partir de uma referência visual de um
"mapa da empresa": um quadro escuro em que cada departamento é um painel numerado em volta de uma
constelação central.

Decisões:

1. **O estado de cada módulo é derivado, não declarado.** A lista de módulos diz quais telas do
   Administrativo implementam cada um; o estado sai de `MENU_ADMINISTRATIVO_LIBERADO`. Assim o mapa
   não pode envelhecer para o lado errado: quando um módulo for liberado, ele acende sozinho, e
   enquanto não for, não há como escrever "em operação" nele (regra 11). O teste trava isso.
2. **Tela da Diretoria, com permissão própria (`gestao.mapa`, migração 0134).** Correção do dono no
   meio do trabalho: o mapa é instrumento de gestão. Quem administra opera um módulo por vez; quem
   dirige precisa do conjunto. Não se reaproveitou permissão operacional.
3. **Numeração por importância para uma associação de moradores**, e não pela ordem em que os
   módulos foram construídos: primeiro o que afeta todo mundo todo dia, por último as conveniências.
4. **O estado está escrito, não só na cor** (selo "Em operação" / "Pronto, ainda não liberado" /
   "Previsto"), e módulo fora de operação não vira link para lugar nenhum.

Visual: fundo escuro com clarão central, neon feito com filtro SVG (`feGaussianBlur` + `feMerge`)
aplicado só nos ramos e nós acesos — sombra de CSS não serve, pinta a figura inteira. O centro passou por três ideias, nesta ordem: a logomarca escrita, a árvore da Olivia e, por fim,
a agenda. A escolha final é da agenda porque ela é o que todos os setores têm em comum — e, entre
três desenhos de agenda que foram ao dono para comparar (lista do que vem aí, mês com dias
marcados, régua de sete dias), ficou a lista: as outras duas mostram quantos dias têm compromisso,
mas não dizem o que é cada um, que é justamente a pergunta de quem dirige. A lista junta eventos
da associação e visitas de Food Truck na ordem da data, cada compromisso numa linha só, com o
nome recortado por reticências quando não cabe.

Estado hoje, por pedido do dono ("vamos considerar somente o que a gente está trabalhando"):
Administrativo, Agenda e Food Truck em operação, todo o resto previsto — o Morador incluído, mesmo
com o portal no ar. O Administrativo entra como em operação por confirmação do dono: é o perfil que
aprova as fichas e cuida dos agendamentos e das faltas, e sem ele o Food Truck não funcionaria.
Como as telas dele ainda não estão no menu enxuto, a derivação sozinha o marcaria como previsto, o
que seria falso; a exceção está nomeada em `EM_OPERACAO_CONFIRMADA`, com a data da confirmação.

O desenho passou por duas rodadas. A segunda virou os módulos em cards presos à linha da Olivia;
vendo pronto, o dono preferiu voltar à constelação e abrir o setor ao tocar no módulo — que é o
que ficou. Cada módulo é um botão do desenho; o setor aberto vai em `?setor=` e um mini card abre
ao lado do próprio módulo, dentro do desenho, com resumo e números — e o card inteiro leva para a
tela do módulo. A seleção na URL, em vez de estado
de componente, mantém a tela servida pelo servidor, faz o botão de voltar funcionar e deixa o
setor ser enviado por link. O alvo de toque de cada módulo é bem maior que o ponto desenhado,
porque o ponto é pequeno demais para o dedo e o rótulo fica longe dele.

O posicionamento do mini card custou três tentativas, todas medidas com Playwright nos 11 setores
em cinco larguras. O que funcionou: âncora em porcentagem do palco (o SVG escala, então pixels
descolam do ponto), `min()` com uma folga vinda do CSS para o card avançar na margem do quadro só
onde ela existe, o rótulo do módulo aberto escondido (o nome já está no cabeçalho do card) e,
abaixo de 1000px, o card inteiro sob o desenho — ali não cabe nada ao lado sem cobrir o módulo.

Os números do Food Truck — fornecedores, visitas marcadas, faltas a tratar e fila — reaproveitam
`indicadoresFoodTruck`, para o mapa e o painel nunca divergirem sobre o mesmo fato.

Estoque e frota passaram do Patrimônio para o Administrativo, e a tela saiu de `/admin` para
`/diretoria/mapa`, com layout próprio sem menu lateral.

Medido com Playwright a 360/390/430/1100 px: 0 colisões entre os 11 rótulos, nenhum rótulo fora do
quadro (o viewBox foi de 520 para 620 de largura porque "Administrativo" era cortado na direita), e
a logomarca centrada e dentro do círculo.

### Mapa de gestão — painel em blocos (25/12/2026)

O mapa deixou de ser a constelação e virou um **painel em blocos**, por escolha do dono depois de
comparar duas artes. O que decidiu: a diretoria precisa ver os números de todos os setores **ao
mesmo tempo**, e a constelação não tinha para onde crescer — com onze setores e dois ou três
números cada, as plaquinhas se atropelavam no celular.

- Bloco maior: a agenda (hoje e os próximos compromissos, eventos da associação e visitas de Food
  Truck na mesma lista).
- Um bloco por setor, com os seus números. O bloco inteiro leva à tela do setor.
- Setor sem fonte de número mostra o resumo, **nunca um zero**: zero parece indicador e seria
  falso (regra 11).
- O estado vai escrito, não só na cor, para a tela ser lida por quem não distingue dourado de
  cinza.
- A Agenda ganhou números reais (eventos no mês e nos próximos sete dias), somando-se aos do Food
  Truck. Os demais setores não têm de onde tirar número ainda.
- A tela se atualiza sozinha a cada 30 segundos, com `router.refresh()`: rebusca só os dados do
  servidor, então a rolagem não se perde. Fica parada enquanto a aba está escondida.
- Mesma tela para a Diretoria e para o Administrativo (migração 0135): os dois precisam olhar para
  os mesmos números para falarem da mesma coisa.
- O padrão virou a seção 18 do DESIGN_SYSTEM, com as cores em variáveis, para ser levado às demais
  telas nas próximas fases.

Pendente de aprovação do dono: levar o padrão às telas do Administrativo, Food Truck e Morador,
onde cada setor abrirá com o painel da ferramenta.

### Mapa de gestão — cabeçalho, saudação e o build quebrado (25/12/2026)

- No topo do painel, o nome **Golden Park Ecolazer Residence**. A logomarca foi testada ali e
  descartada pelo dono.
- O cabeçalho do calendário passou a cumprimentar quem está logado ("Boa tarde, Fulano!"), com a
  data por extenso abaixo. A saudação segue a hora de São Paulo, não a do servidor, que roda em UTC
  e daria boa noite no meio da tarde. Como a tela se recarrega sozinha, ela vira de bom dia para
  boa tarde sem ninguém fazer nada.
- O rótulo "Abrir" saiu dos cards: o card inteiro já é o link. No lugar, uma seta ao lado do nome,
  só nos setores que têm para onde levar.
- **Migrações 0134 e 0135 aplicadas em produção** em 25/12/2026, com autorização do dono, e
  conferidas: os papéis `diretoria`, `gestor_sistema` e `administrador` têm `gestao.mapa`, e o
  módulo que hospeda a permissão (`portal_morador`) está habilitado.

**O deploy esteve quebrado e ninguém percebeu.** Desde o primeiro commit do mapa, o build da Vercel
falhava, então nada do que foi publicado naquele dia chegou ao ar até o conserto. Causa: no
`mapa_gestao.ts`, o import de `food_truck_central` levava a extensão `.js`, posta para o vitest
achar o módulo. O typecheck e os testes aceitam; o Turbopack não. O erro só aparecia na Vercel,
depois do push.

Duas defesas contra a repetição: um teste barra import com `.js` nos arquivos do mapa, e ficou a
lição de que `npm test` e `npm run typecheck` **não** pegam erro de resolução de módulo do
Turbopack — só `npm run build` pega.

## 26/12/2026 — Constelação dos setores (Claude Code)
Pedido do dono: montar o layout em constelação visto num vídeo, com os setores da associação em
volta do centro, e torná-lo a tela principal do login da Diretoria.

Feito: `src/painel/constelacao.ts` (posições, ligações e motivos), `src/site/constelacao.tsx`
(desenho, links e realce só em CSS), bloco `.cst-*` em `app/globals.css`, `/diretoria/mapa`
trocada para a constelação, e a Diretoria passa a cair nela ao entrar.

Decisões:
- As posições são fixas, não calculadas. Um arranjo automático muda a cada mudança de dados, e
  quem usa a tela todo dia precisa reencontrar cada setor no mesmo lugar.
- Só três ligações são desenhadas como vivas (Food Truck–Administrativo, Food Truck–Agenda,
  Administrativo–Agenda), porque só essas dá para apontar no código.
- Nada de JavaScript: o realce ao apontar é `:has` no CSS.

Erros cometidos e corrigidos no caminho, para não se repetirem:
- Importei `./mapa_gestao.js` com extensão, exatamente o erro que tinha quebrado o build na véspera.
  O teste que o pegaria só olhava três arquivos; agora varre `src/` e `app/`.
- O nome do setor não clicava, só o pontinho. Pego ao dirigir a tela de verdade, não nos testes.
- A linha prevista acendia em dourado ao apontar, igual às que já existem.
- O banco de teste é recriado a cada `vitest`: semear a conta antes de rodar testes apaga a conta.

Conferido no app rodando, com conta só de Diretoria: entra em `/diretoria/mapa`, 11 pontos,
3 clicáveis, clicar no nome do Food Truck abre `/admin/food-truck`, o realce muda a linha de 1,6
para 2 px, e de 360 a 1000 px nenhum nome sai do quadro nem encosta em outro.

`npm test` 1087 passando, `npm run typecheck` limpo, `npm run build` completo.

## 26/12/2026 — Blocos do portal cobriam o menu lateral (Claude Code)
O dono mandou a foto do iPad deitado: na tela Regras de uso do Food Truck, as faixas verdes
passavam por cima do menu e saíam do cartão.

Reproduzido num arquivo HTML com o `globals.css` e a mesma estrutura da tela, em iPad deitado, em
pé, iPad Pro e iPad mini: a faixa ficava com 1120 px dentro de uma coluna de 836, centrada nela.

Causa: `.portal-bloco` recebe `width: min(1200px, 94vw); left: 50%; transform: translateX(-50%)`,
uma regra de largura cheia de quando o portal ocupava a página inteira. A trava
`.com-menu-lateral .portal-bloco` existia para desligá-la, mas nenhum componente aplica mais essa
classe — e hoje **todas** as telas do portal passam por `LayoutConta` → `EstruturaAdmin`, isto é,
todas têm menu lateral. A regra estava errada em todas elas; o iPad só deixou isso visível.

Correção: a trava passa a ser `.admin-conteudo .portal-bloco`, que é a coluna de conteúdo de
verdade, no mesmo media query da regra que ela desliga.

Conferido em 12 larguras, de 360 a 1920 px: nenhuma faixa invade o menu, sai do cartão ou cria
rolagem lateral. Teste de regressão em `tests/portal_largura.test.ts`, que também falha se a trava
voltar a depender de uma classe que ninguém aplica.

`npm test` 1091 passando, typecheck limpo, build completo.

## 26/12/2026 — "Sair" na conta, etiquetas e termo "Regras de uso" (Claude Code)
Quatro pedidos do dono, pelas fotos do iPad.

**"Sair" abaixo da foto do perfil.** Esbarrava em duas regras escritas: a 17 dizia que "Sair" nunca
fica no menu da conta e que no Gestor do sistema ele fica no cabeçalho; a 19 dizia que a foto do
cabeçalho não abre menu. As duas eram decisões do próprio dono, e ele as mudou: as regras foram
reescritas no CLAUDE.md com a data. Ao fazer, apareceu que sem menu lateral não havia caminho para
"Meu perfil" — eu mesmo tinha criado esse buraco ao trocar a tela da Diretoria pela constelação.
"Meu perfil" entrou no mesmo menu.

Defeito achado no caminho: o menu da conta ficava visível mesmo fechado. O navegador não esconde
o conteúdo de um `<details>` fechado quando ele está posicionado em absoluto. Nunca tinha
aparecido porque `perfilHref` era sempre `null` e esse ramo do componente nunca era usado.

**Etiquetas com o texto no topo.** Medido no Radar financeiro: 5 px acima, 9 px abaixo. A pastilha
esticava até a altura do seletor de período, mais alto. Resolvido com `inline-flex` centrado, nas
seis pastilhas de texto do sistema, não só na do Radar.

**Termo "Regras de uso".** Varridas as telas do Food Truck e do Administrativo. Trocado em telas,
botões, mensagens de erro e e-mails. Nomes técnicos ficaram: rota, tabela, coluna, função e
componente ainda dizem "regulamento", e nada disso aparece na tela.

Fica uma coisa a decidir: o aceite por PDF continua existindo em paralelo às Regras de uso do
sistema, e agora os dois têm o mesmo nome. Vale aposentar o PDF.

**Título da constelação** saiu da tela; continua na aba e para leitor de tela.

Conferido no app rodando: o menu abre abaixo da foto, com "Meu perfil" e "Sair", dentro da tela, e
o "Sair" leva ao login. `npm test` 1108 passando, typecheck limpo, build completo.

## 26/12/2026 — "Meu perfil" e "Sair" na foto, no portal do fornecedor (Claude Code)
O dono pediu a mesma regra das outras telas no login do Food Truck. Em 25/12 ele tinha pedido para
não mexer nesse portal "por enquanto"; agora é o ajuste que ele tinha anunciado.

Em vez de repetir a condição, o componente passou a ter uma só: `naConta = semLateral ||
menuFornecedor`. Ela decide onde "Meu perfil" e "Sair" vivem, e vale para o Gestor do sistema, o
Administrativo, a Diretoria e o fornecedor. O portal do morador segue com o "Sair" na lateral.

O cabeçalho do fornecedor manteve o desenho: a mesma classe de estilo foi para o botão que abre o
menu, em vez de reescrever o CSS.

Defeito achado ao conferir na tela: a regra `.admin-lateral .admin-menu > li:last-child
{ margin-top: auto }` existia para prender o "Sair" no rodapé, mas mirava o último item. Tirando o
"Sair" da lateral, ela empurrou "Regras de uso" para o pé da coluna. Passou a mirar o próprio
"Sair" (`li:has(.admin-saida)`), e o teste que guardava a regra antiga foi atualizado.

Seis testes guardavam os textos antigos do componente e foram atualizados com o motivo.

Conferido no app rodando, com conta só de fornecedor: lateral com cinco itens colados no topo,
menu da foto com "Meu perfil" e "Sair", fechado com altura zero.

`npm test` 1109 passando, typecheck limpo, build completo.

## 26/12/2026 — Mapa de gestão como página inicial (Claude Code)
O dono: "o mapa de gestão não é um botão, é uma página inicial. Se clicar na logomarca no
cabeçalho também volta para a página inicial".

O card saiu junto com o item de navegação `mapa_gestao`, que era a única razão de ele existir: o
Administrativo e a Diretoria não têm menu lateral, e os atalhos do painel já o excluíam. A grade
do Gestor se alimenta da mesma navegação, então o card sumiu por consequência, não por exceção.

A logomarca apontava para `/admin/painel` em todas as telas. Para a Diretoria isso levava a uma
tela que não é a dela. Agora usa a mesma regra do login. Para não consultar o banco de novo a cada
página, a decisão virou `areaInicialDasPermissoes(permissoes)`, função pura sobre as permissões
que o layout já carregou; `areaInicialDoContexto` passou a chamá-la.

Conferido no app rodando, com duas contas: Gestor do sistema entra na grade, sem o card, e a
logomarca fica na grade; Diretoria entra na constelação, vai para o Food Truck e volta para a
constelação pela logomarca.

`npm test` 1111 passando, typecheck limpo, build completo.

## 26/12/2026 — Atalhos do Início e "Meu perfil" do administrador (Claude Code)
Pedido do dono pela foto do iPad. A linha de atalhos ficou vazia e foi removida (componente e CSS).

Achado: o `perfilHref` do `LayoutAdmin` dependia de uma informação que só o navegador tem (o
caminho), então o administrador ficou sem "Meu perfil" na foto nas telas `/admin`. Os testes ao vivo
anteriores cobriram Gestor, Diretoria e fornecedor, mas não o administrador. Conferido agora com essa
conta em `/admin/painel`, `/meu-perfil` e `/admin/food-truck`.

Pendente de decisão: a tela de Regras de uso do Administrativo ficou sem botão.

`npm test` 1110 passando, typecheck limpo, build completo.

## 26/12/2026 — Regras de uso só no Food Truck (Claude Code)
Decisão do dono. Removido o item da navegação geral; no Administrativo, o botão passou para o menu
de dentro do Food Truck, que abre a mesma tela do fornecedor. Corrigido em PENDENCIAS: o texto não é editável pela administração.

## 26/12/2026 — Vigia da agenda do Food Truck (Claude Code)
Pedido do dono: "agente da agenda do food truck", escolhida a opção de vigiar a agenda e avisar a
administração. `src/servicos/food_truck_vigia.ts` (permissão `food_truck.gerenciar`) e quadro no
Dashboard. A conferência usa a cópia do Google no banco, atualizada uma vez por dia.

`npm test` 1111 passando e 6 ignorados, typecheck limpo. Tela não conferida em navegador.


## 26/12/2026 — Logo centralizada nos e-mails (Claude Code)
Pedido do dono. Ajuste no cabeçalho de `htmlDoAviso` (`src/servicos/email_visual.ts`).

## 26/12/2026 — Backup diário (Claude Code)
Pedido do dono. `.github/workflows/backup.yml`, `scripts/limpar_r2.sh` e `R2_TOKEN` em `enviar_r2.sh`.
Envio e limpeza testados no bucket real com arquivos sintéticos, apagados em seguida. O workflow em si
ainda não rodou: faltam os segredos. Restauração de cópia de produção ainda não testada.

## 26/12/2026 — Concordância obrigatória e teste de ponta a ponta do Food Truck (Claude Code)
Pedido do dono. Percurso testado no navegador com dados sintéticos: ficha, bloqueio antes da
aprovação, aprovação, agendamento, visão da administração, cancelamento e as telas dos dois acessos.
O Google Agenda foi simulado (não há credencial no teste). Sem o Google, o agendamento falha por
inteiro. Não testados no navegador: vaga liberada pela fila, link do e-mail e envio de e-mails.

## 26/12/2026 — Agenda de vistorias (Claude Code)
Pedido do dono. Dentro do Setor de Obras, botão "Agenda de vistorias": obras, reformas e casas desabitadas
com visita semanal; "Sem pendência" em um toque ou "Com pendência" (abre a orientação verbal do manual).
Arquivos: `src/obras/agenda.ts`, `app/admin/projetos/agenda/`, migração `0138`. O vigia avisa visita vencida.
Não publicada e sem migração em produção. Não lê nem escreve no Trello. Também registrado: as migrações
0136 e 0137 já foram aplicadas em produção em 26/12/2026.

## 26/12/2026 — Propostas para o módulo de Contratos (Claude Code)
Pedido do dono: registrar em PENDENCIAS as melhorias sugeridas pelo trabalho jurídico. Só documentação; nada implementado.

## 26/12/2026 — Agenda pendente e filtro de e-mail no Food Truck (Claude Code)
Proposto pelo agente do Food Truck e aprovado pelo dono. A nova tentativa roda na rotina de hora em
hora e **depende do `CRON_SECRET` em Production**; sem ele, a visita fica reservada e aparece no
alerta "sem evento no Google Agenda", mas não é publicada sozinha. Não testado contra o Google real.

## 26/12/2026 — Painel do Setor de Obras (Claude Code)
Pedido do dono. `/admin/projetos` passa a ter o formato do Administrativo (calendário com as vistorias e um
bloco por tela permitida, inclusive Aviso de saída). A lista de projetos foi para `/admin/projetos/cadastro`.
Publicada antes, no mesmo dia: a Agenda de vistorias (PR #213, migração 0138), com 63 casas e os itens OB.
Painel publicado em seguida, com autorização do dono.

## 26/12/2026 — Requisitos de Documentos registrados (Claude Code)
Só documentação, em PENDENCIAS. Nada implementado.

## 27/12/2026 — Agente financeiro (Claude Code)
Pedido do dono. Bloco de documentos no Financeiro, coluna "Contabilidade" em Notas fiscais e botão de
captura lendo os enviados a financeiro@ e contabilidade@ (inclusive em cópia). A rotina diária chegou a
ser feita no ramo e foi retirada antes da publicação: só o Administrativo lê a caixa. Testado com caixa
simulada; não testado contra o Zoho real nem no navegador.

## 27/12/2026 — Veículos dos moradores em "Minha unidade" (Claude Code)
Pedido do dono. Seção "Veículos" no portal (só da própria unidade, com teste), botão fora dos menus
(migração 0139 desativa o atalho) e link em "Cadastros" para a administração continuar cadastrando.
Removidas marcas de conflito de merge que estavam no CHANGELOG, mantendo os dois trechos.
Typecheck e testes rodados em banco local com dados sintéticos; não conferido no navegador.
Publicado em 27/12 (PR #216) e migração 0139 aplicada em produção, com autorização do dono.

## 27/12/2026 — Controle de frota (Claude Code)
Pedido do dono: tela como o relatório geral do Drivvo. Esquema `frota` (migração 0140), permissões
`frota.ver` e `frota.gerenciar`, `src/frota/` e `/admin/frota`. Nomes de motoristas não são importados.
Testado e conferido no navegador com dados sintéticos. Publicado em 27/12 e migração 0140 aplicada
em produção, com autorização do dono.
Lançamento manual e controle de revisões ficam para as próximas etapas.

## 27/12/2026 — ChatGPT — Proteção do histórico e layout da frota
- Atividade: correção solicitada pelo proprietário após identificar o risco de perda com CSV filtrado.
- Arquivos: `src/frota/servico.ts`, `src/frota/conferencia.ts`, `app/admin/frota/`, `app/globals.css`, `app/tema-escuro.css`, `tests/frota.test.ts` e documentação.
- Decisões: comparar todas as ocorrências por campos persistidos (inclusive lançamentos iguais legítimos), preservar IDs/dados locais e incluir apenas novos registros. Sem ID de origem estável, divergência é bloqueada para conferência administrativa; nunca se exclui histórico. Lote atômico e serializado por organização; validação de nome, placa e medidor, sem alteração de esquema.
- Testes: `npm test`: 1139 aprovados, 6 ignorados em 187 arquivos (PostgreSQL 17 local); typecheck, build e fluxo real da tela local (CSV completo, reimportação, rejeição parcial e atualização; larguras 1280, 390 e 320 px).
- Publicação: PR #218 integrado em 27/12 após autorização expressa; Vercel READY em produção, domínio goldenpark.eco.br, commit 4727a3f.
- Próxima etapa: correções retroativas de lançamentos divergentes exigem conferência separada.

## 27/12/2026 — ChatGPT — Resultado líquido da frota e próximos lançamentos
- Atividade: atender a solicitação do proprietário de retirar o sinal negativo da apresentação e registrar as próximas etapas de lançamento pelo portal e leitura de notas de abastecimento.
- Arquivos: `src/frota/painel.ts`, `app/admin/frota/page.tsx`, `tests/frota.test.ts` e documentação.
- Decisão: custo líquido em valor positivo se custos superam receitas; receita líquida positiva se receitas superam custos; zero no equilíbrio. Não alterar saldo de origem, dados, permissões ou importador. Próxima fase registrada, não implementada.
- Testes: `npm test`: 1140 aprovados, 6 ignorados (187 arquivos, PostgreSQL 17); typecheck e build ok; navegador com dois veículos sintéticos, custo líquido R$ 50 e receita líquida R$ 100, sem sinal negativo e sem overflow no celular.
- Publicação: PR #219 integrado em 27/12 após autorização expressa; Vercel READY no domínio oficial, commit 3c5f994.
- Próxima etapa: confirmar critérios e fluxo de lançamento de abastecimentos/manutenções e leitura segura de notas.

## 27/12/2026 — ChatGPT — Cartão Controle de frota na tela inicial
- Atividade: inserir uma caixa própria de Controle de frota na tela inicial do Administrativo, com link direto para `/admin/frota`.
- Arquivos: `src/painel/departamentos.ts`, `src/painel/mapa_gestao.ts`, `tests/mapa_gestao.test.ts` e documentação.
- Decisão: reutilizar os cartões do painel institucional, logo após Administrativo; mostrar apenas a quem tem a permissão existente `frota.ver`. Sem alteração de permissões, banco, constelação da Diretoria ou área do Gestor.
- Testes: 1141 aprovados, 6 ignorados em 187 arquivos (PostgreSQL 17 local); typecheck e build ok. Navegador com conta administrativa sintética em celular: Início, cartão e navegação à frota; após retirar permissão só no banco de teste, cartão ausente e acesso direto negado. Sem overflow.
- Publicação: PR #220 integrado em 27/12 após autorização expressa; Vercel READY em goldenpark.eco.br, commit aec6985.

## 27/12/2026 — ChatGPT — Ficha do Food Truck: e-mail e entrega residencial
- Atividade: corrigir a edição do e-mail pelo login Administrativo e retirar o campo de entrega residencial indicado pelo proprietário.
- Arquivos: ficha e ações do fornecedor, serviços `food_truck_primeiro_acesso`, `food_truck_ficha`, publicação e telas da Agenda, testes e documentação.
- Decisões: edição dedicada pelo `food_truck.gerenciar`, fornecedor com vínculo vigente; contas com outros papéis exigem gestão de usuários, e gestores suas permissões específicas. Valida e-mail e unicidade, revoga sessões antigas e links de redefinição, preserva senha e demais dados. Auditoria/notificação existente, sem envio de novo convite pela ação de salvar. Entrega residencial retirada de leitura, edição e divulgação estruturada; coluna histórica preservada, sem alterar agendamentos ou publicar eventos em lote.
- Testes: 1145 aprovados, 6 ignorados (187 arquivos PostgreSQL 17 local), typecheck/build ok. Navegador em celular com login Administrativo sintético: alteração de e-mail, duplicado recusado, campo ausente e sem overflow; testes de autorização e invalidação de sessão/token.
- Publicação: ramo `chatgpt/foodtruck-email-admin`, homologação; aguarda aprovação expressa para produção.

## 27/12/2026 — ChatGPT — Piloto visual do Início Administrativo
- Atividade: implementar a proposta de tela inicial aprovada pelo proprietário, primeiro passo de padronização visual do site.
- Arquivos: página do painel, componente e apresentação do Início, consulta de agenda do mapa, estilos centralizados/tema escuro, DESIGN_SYSTEM e testes.
- Decisões: reutilizar EstruturaAdmin e logomarca oficial, cabeçalho verde com linha dourada; apresentar apenas pendências acionáveis já existentes e agenda de hoje/amanhã (registros locais, acesso à Agenda completa); cartões compactos de módulos liberados e autorizados; setores previstos recolhidos e sem links. Retirar o cartão circular Administrativo, preservando os atalhos efetivamente liberados. Manter Gestor, Diretoria, Obras, demais perfis, integrações, agentes e regras intactos.
- Testes: 1148 passaram, 6 ignorados em 188 arquivos (PostgreSQL 17 local), typecheck e build ok. Navegador com login e eventos/fornecedor sintéticos em 1440/1280/1024/768/430/390/375/320 px no claro e 1280/390/320 no escuro, sem overflow; agenda e frota acessíveis, setores previstos recolhidos, frota ocultada e acesso direto recusado após revogação apenas no teste.
- Publicação: homologação no ramo chatgpt/inicio-admin-piloto; aguarda autorização expressa, sem produção ou migração.
- Próxima etapa: validar o piloto com o proprietário e padronizar as telas por módulo.

### 2026-12-28 — Claude Code — Fase 01: segurança e proteção (Sistema Meunier)
- Verificado: repositório público; backup nunca concluiu (segredo ausente, bucket vazio); histórico sem credenciais nos padrões procurados; dependências sem vulnerabilidades.
- Feito no Neon (reversível): cópia manual `fase01-producao-2026-12-28`; conexões do ramo com dados reais desativadas.
- Neste ramo, sem publicar: aviso de falha do backup, ajuste do CI e documentação.
- Não feito: repositório privado (impacta Vercel, CI e proteção da main) e regra da main (só pelo proprietário).

### 2026-12-28 — Claude Code — Subagentes tecnológicos e colaboração com o ChatGPT
- Atividade: cinco subagentes, regras de delegação, fluxo por issues, modelos de issue e pull request, etiquetas. Carga do caixa suspensa.
- Arquivos modificados: `.claude/agents/`, `.github/`, `AGENTS.md`, `CLAUDE.md`, `docs/`.
- Decisões técnicas: sem memória automática nos subagentes (a documentação versionada é a memória); sem acesso a conectores.
- Testes realizados: delegação aos cinco pelo Claude Code em linha de comando, somente leitura; suíte e tipos conferidos antes do commit.
- Resultado da publicação: pull request aberto, sem merge.
- Pendências e próxima etapa: aprovação do proprietário.

### 2026-12-28 — Claude Code — Consolidação no Sistema Meunier e trava dos subagentes
- Atividade: sessão principal assume o pull request dos subagentes; trava de comandos por subagente; levantamento de duplicidade do caixa.
- Arquivos modificados: `.claude/`, `tests/guarda_subagentes.test.ts`, `CLAUDE.md`, `docs/`.
- Decisões técnicas: trava por hook no cabeçalho de cada agente, sem alterar as permissões da sessão principal.
- Testes realizados: suíte e tipos; delegação aos cinco por linha de comando. Nesse teste a trava não atuou (pasta não marcada como confiável).
- Resultado da publicação: mesmo pull request, sem merge.
- Pendências e próxima etapa: conferir a trava em sessão interativa; proteger a `main`; aprovação do proprietário.

### 2026-12-28 — Claude Code — Ajustes após a revisão do ChatGPT
- Atividade: retirado o terminal dos cinco subagentes (substitui a trava por hook); levantamento de custos da privatização; tentativa de proteger a `main`.
- Arquivos modificados: `.claude/agents/`, `tests/guarda_subagentes.test.ts`, `CLAUDE.md`, `docs/`.
- Decisões técnicas: bloqueio pela lista de ferramentas, que não depende de hook nem de pasta confiável.
- Testes realizados: ensaio em cópia isolada com remoto local; nenhum agente conseguiu enviar (0 referências no remoto). Suíte e tipos.
- Resultado da publicação: pull request aberto, sem merge.
- Pendências e próxima etapa: proprietário proteger a `main` (a sessão não tem permissão) e configurar o backup.

### 2026-12-28 — Claude Code — Revisão da rotina de backup
- Atividade: R2 pela API S3, papel dedicado no banco, limites, alerta e teste de restauração.
- Arquivos modificados: `scripts/`, `.github/workflows/`, `tests/`, `BACKUP_RECUPERACAO.md`, `docs/`.
- Decisões técnicas: BYPASSRLS só no papel de backup (sem ele o `pg_dump` falha, não gera cópia parcial); segredos no ambiente `backup`, restrito à `main`.
- Testes realizados: banco local com o papel dedicado; R2 simulado com conferência da assinatura. R2 e Neon reais não testados.
- Resultado da publicação: no pull request, sem merge.
- Pendências e próxima etapa: proprietário cadastrar credenciais e autorizar.

### 2026-12-28 — Claude Code — Backup retirado deste pull request
- Atividade: a rotina de backup passou para o ramo `claude/backup-r2`, por autorização do proprietário.
- Resultado da publicação: sem merge.
