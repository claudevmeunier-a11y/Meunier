# Changelog

## 26/12/2026 — Fiscalização de obras e regras de mudança
- Nova tela **"Fiscalização de obras"**: orientação verbal, notificação de infração, protocolo de entrega, multa
  (com nova multa a cada 10 dias corridos), notificação extrajudicial e regularização, com fotos e histórico.
- Lista de infrações do Manual rev. 03 e prazos em dias úteis com os feriados de Mirassol.
- O quadro de pendências avisa nova vistoria, envio por AR, prazo vencido e nova multa.
- Mudança não pode mais ser pedida para sábado, domingo ou feriado; a decisão aprovada mostra o horário permitido.
- O sistema não gera os formulários oficiais de notificação: eles continuam sendo preenchidos nos modelos em PDF.
- **Para funcionar no site, faltam as migrações 0136 e 0137 em produção (só com autorização).**

## 26/12/2026 — Processos de obra pelo site
- O morador ganha **"Minha obra"**: envia o projeto, anexa documentos, responde pendências e acompanha o andamento.
- O Setor de Obras conduz em **"Processos de obra"**: conferência, pedido de correção, envio ao Jurídico,
  aprovação ou recusa, início, vistorias e conclusão. O Jurídico dá o parecer no mesmo histórico.
- A tela do Setor de Obras separa as pendências em duas frentes: **Fiscalização de obras** e **Autorização de mudança**.
- Não envia e-mail nem controla validade de documentos ou prazos legais.
- **Para funcionar no site, falta aplicar a migração 0136 no banco de produção (só com autorização).**

## 26/12/2026 — Vigia do Setor de Obras
- A tela do Setor de Obras ganha o quadro **"Pendências do setor"**: mudanças paradas no setor
  (destacando data vencida ou nos próximos 7 dias) e exclusões de projeto aguardando a Diretoria.
- Somente leitura, sem IA e sem serviço novo. Não envia e-mail.

## 26/12/2026 — Contratos: vencimento lido do PDF
- No cadastro, o campo Vencimento pode ficar em branco: o sistema lê a data (ou o prazo) no texto do PDF.
  Se a data informada divergir da lida, mantém a informada e avisa.
- Sem IA e sem serviço novo. PDF apenas digitalizado (imagem) não é lido.

## 26/12/2026 — Vigia da agenda do Food Truck
- O Dashboard do Food Truck do Administrativo ganha o quadro **"Alertas da agenda"** (próximos 14
  dias): vagas excedidas, divergências com o Google Agenda, eventos sem fornecedor ou categoria,
  visitas de hoje sem confirmação e dias sem nenhum Food Truck.
- Somente leitura, sem IA e sem serviço novo. Não envia e-mail.

## 26/12/2026 — Regras de uso só no login do Food Truck
- "Regras de uso" sai da navegação geral e da grade do Gestor do sistema; no Administrativo passa a
  ser um botão do menu de dentro do Food Truck. No fornecedor continua como está.

## 26/12/2026 — Início do Administrativo sem atalhos; "Meu perfil" na foto
- Saem do Início do Administrativo os botões "Regras de uso" e "Meu perfil".
- Corrigido: para o administrador, o menu da foto nas telas `/admin` mostrava só "Sair", e a tela
  "Meu perfil" trazia o menu lateral de volta. Agora nenhum perfil desse layout tem menu lateral, e a
  foto sempre abre "Meu perfil" e "Sair".
- A tela `/admin/food-truck/regras` continua existindo, mas sem botão que leve a ela.

## 26/12/2026 — O Mapa de gestão é página inicial, não módulo
- O **card "Mapa de gestão" sai da grade do Gestor do sistema**: ele não é um módulo da
  plataforma, é a tela inicial de quem dirige. O item foi removido da navegação, que é de onde a
  grade se alimenta.
- A **logomarca do cabeçalho** passa a levar à página inicial **do próprio perfil**: a grade para o
  Gestor do sistema, o painel para o Administrativo, a constelação para a Diretoria. Antes levava
  todo mundo para `/admin/painel`, e a Diretoria caía numa tela que não é a dela.
- A decisão de qual é a página inicial virou uma função sobre as permissões
  (`areaInicialDasPermissoes`), para o layout não repetir a consulta que já faz.

## 26/12/2026 — "Meu perfil" e "Sair" na foto do perfil, também no Food Truck
- No portal do fornecedor do Food Truck, **"Meu perfil" e "Sair" saem do menu lateral** e passam a
  abrir no menu da foto do perfil, como nas demais telas. A lateral fica só com a navegação:
  Controle, Agendamento, Histórico de visitas, Minhas avaliações e Regras de uso.
- Corrigido de passagem: a regra que fixava o "Sair" no rodapé da lateral pegava o **último item**,
  fosse ele qual fosse. Sem o "Sair" ali, ela jogava "Regras de uso" para o pé da coluna. Agora a
  regra olha o próprio "Sair".
- Regras 17 e 19 do CLAUDE.md incluem o portal do fornecedor.

## 26/12/2026 — "Sair" na foto do perfil, termo "Regras de uso" e ajustes de tela
- Nas telas sem menu lateral (Gestor do sistema, Administrativo e Diretoria), o **"Sair" sai do
  cabeçalho** e passa a ser o último item do menu que abre ao clicar na foto do perfil. "Meu perfil"
  entra no mesmo menu, o que devolve o caminho da ficha nessas telas (regra 19).
  Regras 17 e 19 do CLAUDE.md atualizadas.
- Corrigido: esse menu aparecia mesmo fechado. O navegador não esconde sozinho um conteúdo
  posicionado em absoluto dentro de um `<details>`. Nunca tinha aparecido porque o menu não era
  usado por nenhuma tela.
- As **etiquetas** ("Unidades · 655", "Regime · competência" e outras pastilhas do sistema) passam
  a centrar o próprio texto. Esticadas pelo vizinho mais alto da linha, o texto ficava colado no
  topo: 5 px acima e 9 px abaixo no Radar financeiro.
- No Food Truck e no Administrativo, o que o usuário lê é **"Regras de uso"**, não "regulamento".
  Trocado em telas, botões, mensagens de erro e e-mails. Os nomes técnicos (rota, tabela, coluna,
  função) continuam como estão.
- A tela da Diretoria não repete mais o título "Mapa de gestão": a constelação já se apresenta.
  O título continua na aba e para leitores de tela.

## 26/12/2026 — Correção: blocos do portal passavam por cima do menu lateral
- No iPad deitado (e em qualquer tela acima de 600 px) os blocos das telas do portal — Regras de
  uso, Agendamento, Histórico, Meu perfil, portal do morador e Restaurante — se esticavam pela
  largura da janela e cobriam o menu lateral.
- Causa: `.portal-bloco` tem uma regra de largura cheia, escrita quando o portal ocupava a página
  inteira. A trava que a desligava dependia da classe `com-menu-lateral`, que nenhum componente
  aplica mais. Hoje todas as telas do portal ficam dentro do menu lateral, então a regra estava
  errada em todas elas.
- Correção: a largura cheia é desligada dentro de `.admin-conteudo`, que é a coluna de conteúdo de
  verdade. Conferido de 360 a 1920 px, incluindo iPad em pé e deitado.

## 26/12/2026
- A tela principal da Diretoria passa a ser a **constelação dos setores**: o Golden Park no centro,
  os onze setores em volta e as ligações que existem de verdade entre eles. Os setores em operação
  são clicáveis e abrem o próprio módulo; apontar um setor acende as linhas dele.
- O Administrativo segue com o painel em blocos no Início. São telas diferentes para trabalhos
  diferentes: a Diretoria vê o conjunto, o Administrativo opera o dia a dia.
- Quem entra com perfil de Diretoria cai direto na constelação.
- O arranjo do desenho muda no celular (duas colunas), porque onze nomes não cabem em volta de um
  círculo numa tela de 360 px.
- O teste que proíbe `import` com extensão `.js` passa a varrer `src/` e `app/` inteiros. Antes
  olhava só três arquivos escolhidos a dedo, e por isso deixou o erro voltar.
- DESIGN_SYSTEM seção 19.


## Mapa de gestão do Golden Park (Diretoria)

- Nova tela **Mapa de gestão**, no menu da Diretoria (`/admin/mapa`): a associação inteira em uma
  tela, sem menu lateral. No centro, a data de hoje e os próximos compromissos da associação
  (eventos e visitas de Food Truck na mesma lista) — é a agenda que liga todos os setores. Em
  volta, um módulo por ponto; tocar num
  módulo abre um mini card ao lado dele, dentro do próprio desenho, com o resumo e os números
  daquele setor; o card inteiro leva para a tela do módulo. O setor aberto vai na URL (`?setor=`),
  então o voltar funciona e o link pode ser enviado. O Food Truck mostra fornecedores, visitas
  marcadas, faltas a tratar e fila, dos mesmos indicadores do painel do módulo. Abaixo de 1000px
  o card abre inteiro sob o desenho, porque ao lado ele cobriria o módulo.
- Os módulos são numerados por importância para uma associação de moradores: Administrativo,
  Agenda, Morador, Financeiro, Segurança, Manutenção, Obras, Jurídico, Patrimônio, Food Truck e
  Restaurante. O mesmo número aparece no ramo e no painel.
- O estado de cada módulo é **derivado** da navegação liberada (`MENU_ADMINISTRATIVO_LIBERADO`),
  nunca escrito à mão: o mapa não consegue anunciar como operacional um módulo que ninguém abre
  (regra 11). Módulo fora de operação não vira link. Hoje: Administrativo, Agenda e Food Truck em
  operação; o resto previsto. Estoque e frota passaram do Patrimônio para o Administrativo.
- Migração `0134_mapa_gestao_diretoria.sql`: permissão `gestao.mapa`, concedida à Diretoria e ao
  Gestor do Sistema. O Administrativo opera um módulo por vez; a visão do conjunto é de quem dirige.
- A tela fica em `/diretoria/mapa`, com layout próprio sem lateral (`LayoutAdmin semLateral`).
- Os números do Food Truck só são lidos para quem tem `food_truck.gerenciar`.

## [Não lançado]
- Food Truck: o botão "Avaliações" passou a se chamar "Minhas avaliações", e a tela mostra, abaixo da nota do fornecedor, a média dos Food Trucks da mesma categoria, com quantos fornecedores entram na conta e se ele está acima, abaixo ou na média.
- Administrativo: novo botão "Regras de uso" no menu, com a mesma tela que o fornecedor vê — a mesma página, não uma cópia, para os dois textos não divergirem.
- "Meu perfil" do Food Truck: os três botões ficam sempre na mesma linha, do mesmo tamanho e da mesma altura; no celular a fonte encolhe em vez de um deles descer de linha.
- Regras de uso: linguagem corrigida para condomínio horizontal. O morador do Golden Park mora em casa, então ele "sai de casa" e "vem até a praça"; não "desce".
- Avaliações do Food Truck. O morador dá nota de 1 a 5 estrelas e escreve um comentário sobre uma visita que já aconteceu, na própria agenda do portal; o fornecedor vê em "Avaliações" a média com meia estrela (4,5 são quatro cheias e meia), a nota ao lado, a distribuição das notas e os comentários recebidos. Uma avaliação por morador por visita, que pode ser corrigida. A Administração esconde um comentário ofensivo sem apagar a nota.
- Ciência das regras: passou da ficha de cadastro para o agendamento. A ficha agora é só preenchimento e aprovação pela Administração; a confirmação "li o regulamento e estou ciente das regras" é marcada a cada agendamento e fica gravada na ficha.
- "Meu perfil" do Food Truck: os botões "Editar dados", "Trocar senha" e "Trocar e-mail" ficam do mesmo tamanho e alinhados, em três colunas na tela larga e duas no celular.
- Central do Food, filtro "De"/"Até": o botão Filtrar passa para a mesma linha dos dois campos, os três com 36 px de altura e alinhados. Os campos ficam mais estreitos, com fonte e ícone ajustados para "dezembro de 2026" caber inteiro. Abaixo de 360 px o botão desce de linha, porque ali o mês por extenso seria cortado.
- Central do Food: os botões "Consultar agendamentos" e "Gerenciar fornecedores" ficaram mais baixos (de 80 px para 51 px no celular), lado a lado e do mesmo tamanho.
- Regras de uso do Food Truck: títulos das seções encurtados e faixa mais compacta — os treze cabem em uma linha de 360 px para cima. Cada seção passou a abrir ao toque na faixa, e todas começam fechadas, de modo que a tela inteira serve de índice.
- Food Truck: novo botão "Regras de uso" no menu do fornecedor, com a tela correspondente. Explica em linguagem didática as regras do sistema — cadastro, vagas do dia, um Food Truck por tipo, uma visita por semana, janela de 30 dias, confirmação de presença, cancelamento, faltas e fila de espera —, cada uma com o motivo de existir, e termina com 16 perguntas frequentes. Os números (vagas, horário, hora limite, meses de bloqueio) são lidos da Parametrização da organização, não escritos à mão.
- Central do Food, filtro "De"/"Até": trocado o flex por grade de duas colunas iguais. Os campos ficam do mesmo tamanho, lado a lado e com 16 px entre eles em qualquer largura; antes encostavam um no outro e, em tela estreita, um descia de linha.
- Central do Food: os botões "Consultar agendamentos" e "Gerenciar fornecedores" ficam lado a lado, do mesmo tamanho, e mais baixos (de 80 px para 51 px no celular).
- Central do Food, filtro "De"/"Até": o espaço entre os dois campos passa de 8 px para 16 px, para não se lerem como uma caixa só. Abaixo de 380 px de tela cada campo ocupa a sua própria linha, do mesmo tamanho, porque lado a lado "dezembro de 2026" ficaria cortado.
- Central do Food, "Agendamentos por mês": as barras voltam a ser proporcionais aos valores. A altura em porcentagem era calculada contra a coluna inteira, de altura automática, e saíam quase todas do mesmo tamanho (87 aparecia igual a 108). Agora a barra mede dentro de uma área de altura própria.
- Central do Food, "Agendamentos por mês": os 12 meses cabem na tela do celular, sem corte nem rolagem lateral. Em painel estreito o rótulo do mês mostra só o número, já que o período está no topo da seção.
- Central do Food, filtro "De"/"Até": os dois campos ficam do mesmo tamanho e dividem a linha, e o botão Filtrar não monta mais por cima do campo "Até".
- Central do Food: os dois gráficos de rosca ("Fornecedores por categoria" e "Reservas do mês") passam a trazer os rótulos por fora, ligados à fatia por uma linha, com nome, quantidade e percentual. Sai a legenda ao lado, que espremia os nomes letra a letra no celular. Fatia sem registro aparece numa linha à parte, em vez de sumir.
- Agenda do morador e cartão "Hoje" do dashboard passam a usar a mesma fonte: visitas de Food Truck do sistema e eventos da associação. O arquivo do Google deixa de aparecer no dashboard. A visita cancelada no sistema não aparece mais como agendada.
- Agenda do morador mostra a situação de cada visita de Food Truck: Confirmado (verde), Cancelado (vermelho), Faltou (amarelo) e A confirmar (neutro).
- Menu lateral da administração reduzido a Agenda e Food Truck, mais Meu perfil e Sair. As telas de financeiro, notas fiscais, tesouraria e perfis seguem existindo, protegidas por permissão. Teste de financeiro atualizado para o novo menu.
- Arquivo do Google: consulta da agenda da administração ignora registros inativos.
- Food Truck: a Administração passa a enviar o link de primeiro acesso pela ficha do fornecedor. As 111 contas vindas do grupo de WhatsApp existem e estão ativas, mas nenhuma tem senha utilizável, e 33 ainda estão com endereço provisório. Agora, quando o fornecedor informa o e-mail dele, a Administração registra na ficha e manda o convite no mesmo passo: link de 72 horas, de uso único, sem senha no e-mail. O fornecedor cria a própria senha, completa a ficha e aceita o regulamento; a aprovação continua manual. Não depende da caixa foodtruck@ estar ativa. A senha temporária continua existindo como alternativa para quem não tem e-mail em uso.
- Food Truck: a Administração passa a poder anular a punição de falta de um fornecedor, com motivo obrigatório registrado em auditoria. Antes não havia como desfazer: uma falta aplicada automaticamente ficava aplicada, e só dava para mexer no banco. A regra continua dura e automática para todos — justificativa com foto foi considerada e descartada, porque reabriria a negociação que o prazo de cancelamento fecha e obrigaria a Administração a julgar provas. A visita continua no histórico como falta, porque foi o que aconteceu; o que se anula é a pena, e a exceção fica visível e rastreável.
- Food Truck: tipo principal na ficha e um de cada tipo por dia. A ficha passa a declarar de 1 a 2 tipos principais — o que o Food Truck é, não tudo o que vende —, e a lista de tipos de comida continua servindo só para busca e divulgação. A partir daí, só entra um Food Truck de cada tipo principal por dia, olhando o dia inteiro e não a vaga: um churros na vaga de doce e um churros-e-pastéis na de salgado seriam dois churros na mesma noite. Quem é dos dois declara os dois e colide com os dois grupos, o que torna o exagero custoso em datas. Fornecedores especiais ficam fora, porque atendem em outro horário e outro lugar, e ficha sem tipo principal não bloqueia nem é bloqueada. Migração 0132.
- Food Truck: a vaga Diversos passa a ser oferecida à fila de espera a 24 horas da visita, quando nenhum fornecedor de Diversos a ocupou — ela fica vazia em dois de cada três dias, enquanto o salgado lota em quase metade. A fila daquela data é chamada na ordem: primeiro quem é de Diversos, depois salgado e doce por ordem de chegada. O agendamento é direto, e não convocação, porque a 24 horas de distância um prazo de 30 minutos passaria em branco e a vaga se perderia; o e-mail avisa que dá para cancelar sem penalidade, já que só não aparecer vira falta. Entrar na fila continua livre: quem tem o mesmo tipo principal de alguém já agendado apenas não é chamado enquanto o conflito existir, porque o outro pode cancelar.
- Food Truck, pedido de cadastro por e-mail: quem já tem acesso passa a ser atendido antes do teto diário. Ele não cria conta, então não devia ser barrado por um limite de contas novas — atingido o teto, até um fornecedor já cadastrado deixava de receber a orientação de senha. E quem esbarra no teto agora recebe resposta dizendo que o pedido chegou e será tratado pela Administração, que é avisada no mesmo momento; antes o sistema não respondia nada e o fornecedor ficava sem retorno, propenso a reenviar e a esbarrar também no limite de um pedido por remetente a cada 24 h. Pedido repetido continua sem resposta, para não realimentar envios em série.
- Food Truck: tela "Vincular cadastro", na Central. Parte dos fornecedores foi cadastrada a partir do grupo de WhatsApp, sem o e-mail deles, e ficou com endereço provisório. Quando um desses pede cadastro por e-mail, o sistema não o reconhece e abre uma conta nova, separada da ficha que tem o histórico, as visitas futuras e a vaga fixa. A tela mostra os pedidos sem histórico ao lado das fichas de e-mail provisório, sugerindo primeiro a de mesmo WhatsApp e dizendo o que cada vínculo preserva. Confirmado o vínculo, o e-mail verdadeiro passa para a ficha existente, a conta aberta pelo pedido é removida e o fornecedor recebe um novo link de primeiro acesso. A aprovação do cadastro continua manual e separada. A lista some sozinha quando não houver mais ficha com e-mail provisório.
- Tesouraria: o painel passa a contar a taxa associativa e a verba de investimento como uma arrecadação só, que é o que o morador paga para a associação operar. O fundo de reserva fica fora, por ter destinação do estatuto, e a taxa extraordinária também, por pertencer ao projeto que a aprovou. A cobertura de 2026 sai de 92,8% para 102,9%: a verba de investimento já vinha pagando operação. A tela diz que é a leitura de gestão do Golden Park, e que a prestação de contas oficial continua sendo a da administradora, no plano de contas padrão dela.
- Tesouraria: tela nova de decisão para o diretor tesoureiro e o adjunto, no padrão animado do painel do Food Truck. Responde se a taxa associativa paga o custeio, quanto custa cada unidade por mês contra o que ela paga, quanto falta por mês, e qual reajuste equilibraria a conta. Mostra em que o dinheiro é gasto, de onde ele vem, a taxa contra o custeio mês a mês e a cobertura ao longo do ano. Quando a taxa não cobre o custeio, a tela diz de onde está saindo a diferença — o que importa para a decisão sobre o fundo de investimento. Acesso restrito a quem tem `contabilidade.ver`.
- Infográficos: os gráficos animados do Food Truck passaram a ser compartilhados (`src/site/infograficos`), com colunas comparadas, medidor de cobertura, legenda de rosca com valor formatado e linha de tendência com escala ajustada, que dá relevo a séries de variação pequena.
- Food Truck: pedido de cadastro por e-mail (foodtruck@goldenpark.eco.br). O sistema cria a conta pendente com o papel Food Truck, responde com o passo a passo e um link de primeiro acesso (sem senha no e-mail) e avisa a Administração. A aprovação continua manual. **Desligado** até a ativação.
- Contabilidade: o conversor do demonstrativo passa a reconhecer as nove receitas que faltavam no mapa (publicidade, juros recebidos, recuperação de despesas e de custas, honorários repassados, tags e cartões, taxa de análise de projetos, arrecadação para eventos e créditos diversos). Sem elas, o caixa escriturado divergia do resultado do mês. Teste de regressão cobre a lista inteira das receitas que os demonstrativos trazem.
- Acesso por mandato: o papel passa a ter início e fim de vigência. Um diretor continua morador e, enquanto o mandato vige, o mesmo login soma as ferramentas do cargo ao portal do morador; vencido o prazo, elas somem sozinhas no acesso seguinte, sem ninguém revogar nada. O vínculo não é apagado — fica no histórico dizendo quem exerceu o cargo e até quando, que é o que a prestação de contas de exercícios passados precisa saber. A segregação de funções passa a comparar só papéis que convivem no tempo. Papéis da tesouraria criados: Tesouraria (ver e lançar) e Tesouraria — fechamento (ver e encerrar a competência), separados porque quem lança não fecha o mês. Migração 0125.
- Contabilidade própria (fase 1): plano de contas contábil de 170 contas no padrão NBC ITG 2002 (R1), lançamentos em partida dobrada com conferência de débito e crédito, balancete, demonstração do resultado e balanço patrimonial. Conversão dos demonstrativos publicados em lançamentos, corrigindo obra para imobilizado, captação com restrição para patrimônio social, retenção para obrigação a recolher e amortização para baixa de passivo. Área restrita: só quem tem `contabilidade.ver` entra, e quem lança não encerra a competência. Migração 0124.
- Financeiro: reclassificação do demonstrativo pela estrutura da associação (fase 1). A contabilidade mantém o plano de contas dela; o sistema traduz na leitura, pelo de-para das contas, e separa custeio, investimento, financiamento e contas de passagem. O portal do morador ganha "Como o mês se divide" e quanto da taxa cobre o custeio; a administração mostra as contas que chegaram sem classificação, resolvidas por quem tem a permissão de lançamento. Migração 0123.
- Biblioteca: o regulamento interno passa a ficar em Documentos institucionais, junto do estatuto social, e a pasta Regulamento interno sai da tela. A categoria continua aceita no banco, para não quebrar o histórico dos documentos arquivados.
- Administração: o botão "Controle de veículos" passa a se chamar "Controle de frota" (título da tela igual).
- Administração: tela "Financeiro". A administradora envia o PDF do demonstrativo mensal, o sistema lê os totais (contas, receitas e grupos de despesa) e guarda como rascunho; a Diretoria confere e publica para os moradores. Nomes e lançamentos individuais não são guardados.
- Envio de documentos: PDF digitalizado que começa com quebras de linha antes do cabeçalho passa a ser aceito, na biblioteca e nos documentos de mudança. Só espaço em branco é tolerado antes do cabeçalho, e só nos primeiros 1024 bytes.
- Portal do morador: o botão "Financeiro" do menu passa a se chamar "Prestação de contas" (título da tela igual). Na Minha unidade, Boletos, Encomendas e Reservas ficam com a etiqueta "Em desenvolvimento".
- Minha unidade: atalhos em ícones (Documentos da unidade, Boletos — em breve, Ocorrências e reclamações, Notificações e infrações, Dependentes, Encomendas, Reservas, Aviso de saída, Prestação de contas, Histórico).
- Início do morador: abaixo da caixa em flash, a agenda do mês igual à da administração (calendário, lista do dia e ficha do evento), só para consulta. WhatsApp do food truck aparece só se o fornecedor autorizou a divulgação.
- Biblioteca: três pastas novas — Atas, Regulamento interno e Informações úteis —, para receber os documentos que estavam no Sentinel. São pastas gerais (morador e funcionários), como as demais públicas. Migração 0122.
- Agenda: no painel Evento, o WhatsApp do food truck aparece como número em texto com um ícone do WhatsApp que abre a conversa no app.
- Agenda: faixa verde do painel Evento com a mesma altura das outras fichas; botão de WhatsApp em verde.
- Portal do morador: novo botão "Financeiro" com a prestação de contas mensal da associação, na estrutura do demonstrativo do boleto (contas, receitas, despesas por grupo e resumo). Números e barras em movimento, passagem mês a mês e botão de pausa. Só totais consolidados e só meses publicados. Migração 0121.
- Agenda da administração: o painel "Compromisso" passa a se chamar "Evento", com o mesmo cabeçalho das outras fichas; botões de WhatsApp (verde) e Instagram com cor visível; dados da ficha alinhados.
- Vagas fixas do Food Truck: caixa "Confirmação por e-mail", desligada por padrão. Quando a administração liga (a pedido do fornecedor), as visitas daquela vaga recebem o e-mail de confirmação e seguem a regra de falta dos não fixos. Migração 0120.
- Agenda da administração: ao clicar numa visita de food truck, o painel do compromisso mostra a ficha completa (tipos de comida, especialidade, pagamento, encomendas, entrega, observação) e os botões de cardápio (link ou PDF), WhatsApp e Instagram.
- Agenda da administração (mês): a lista do dia tem a mesma altura do calendário; com muitos eventos a fonte diminui e, no limite, a lista rola.
- Food Truck: só fornecedores sem vaga fixa recebem o e-mail de confirmação de presença (e a falta automática). Quem tem vaga fixa não recebe e-mail e cancela pelo portal quando não puder vir.
- Agendamento do Food Truck: calendário e quadro do dia ocupam toda a largura da tela.
- Login: redefinir a senha pelo link do e-mail desbloqueia a conta travada por tentativas incorretas; durante o bloqueio, a tela avisa "Conta bloqueada temporariamente" em vez de "Credenciais inválidas".
- Agenda da administração (mês): sem as bolinhas no calendário e calendário e lista em duas colunas iguais.
- Caixa em flash (eventos de hoje com logos, artes e efeito flash) também no topo da Agenda da administração e da Agenda do portal (usada pelo Restaurante). Na administração, o toque abre o detalhe do evento na própria agenda; no portal, a tela de detalhes do evento.
- Dashboard do Food Truck: o quadro "Categorias no período" passa a se chamar "Reservas por categorias no período".
- Biblioteca com 8 pastas, sempre visíveis conforme o perfil: Documentos institucionais, Regulamentos de áreas comuns, Leis, Decretos, Projetos da associação, Comunicação interna e Guias (só funcionários) e Comunicados (geral). O estatuto foi para "Documentos institucionais"; o regulamento das áreas comuns fica dentro da sua pasta. Envio pela administração já oferece as novas pastas. Migração 0119.
- Agenda dinâmica do morador: à esquerda a identidade de quem promove (ícone de food truck; logo do perfil do Restaurante; logo do Golden Park para eventos da associação), no meio o nome/título e à direita a logomarca do food truck ou a arte do evento.
- Detalhes do evento: "Tipos de comida" não aparece quando o fornecedor não preencheu; botão "Agenda completa" com texto visível.
- Menu do morador: "Meu perfil" com ícone de uma pessoa.
- Tela inicial do morador fica só com a saudação e a agenda dinâmica: saem os indicadores (solicitações, reservas, ocorrências), "Minhas solicitações", "Próximas reservas" e "Agenda da associação". As telas dessas áreas continuam existindo.
- Portal do morador: tocar em um evento (agenda dinâmica ou quadro "Agenda da associação") abre a tela de detalhes do evento (/portal/agenda/evento), com a arte ou a logomarca em destaque, data e horário e as informações da ficha: do evento (local, responsável, descrição) ou do food truck (tipos de comida, especialidade, formas de pagamento, encomendas, entrega, cardápio, Instagram e WhatsApp se autorizado). Sem CPF, endereço ou documentos.
- Portal do morador: "Meu perfil" sai do menu da foto no cabeçalho (continua no menu lateral).
- Agenda dinâmica do morador com transição em flash (clarão dourado rápido, imagem entrando com zoom e texto deslizando) a cada troca; clicar em qualquer ponto de um evento abre a agenda completa.
- Menu lateral do morador, por enquanto, só com Início, Biblioteca, Meu perfil, Minha unidade e Ranking do tênis; sem a caixa "Buscar no menu" e sem o título "Menu". As demais telas continuam existindo e a busca do cabeçalho segue disponível.
- Portal do morador, agenda dinâmica maior (196 px de altura) com a logomarca do fornecedor de food truck (da ficha de cadastro, em círculo dourado) e a arte dos eventos da associação e do restaurante, em destaque ao lado do texto.
- Portal do morador: horário da agenda dinâmica sem segundos (ex.: 14:00–18:00); quadro "Agenda da associação" da tela inicial passa a ler a Agenda Oficial (próximos 30 dias, com food trucks).
- Portal do morador: cabeçalho com o título "Portal do morador" em fonte maior e caixa de busca que procura, só no que a conta pode ver, áreas do portal, perguntas frequentes, comunicados publicados e eventos da agenda (nova tela /portal/busca).
- Agenda do morador ligada à Agenda Oficial da associação (a mesma da administração): o perfil Morador passa a ter a permissão agenda.ver (migração 0118) e a agenda dinâmica da tela inicial lê a Agenda Oficial.
- Tela inicial do morador: sai o quadro "Acesso rápido" (as áreas continuam no menu lateral).
- Portal do morador: "Aviso de saída" sai do menu lateral e do acesso rápido e passa a ser um botão dentro de "Minha unidade".
- Portal do morador: botão "Ranking do tênis" no menu lateral (em ordem alfabética), que abre em nova aba o aplicativo do ranking (https://ranking-de-tenis-golden-park.web.app/login). O menu passa a aceitar endereços externos, sempre em nova aba.
- Tela inicial do morador: agenda dinâmica no topo, alternando a cada 6 segundos os eventos do dia (associação e food trucks, para quem vê a agenda) e os comunicados publicados. Pausa ao passar o mouse ou focar, setas e pontos para navegar, barra de tempo; respeita a opção de reduzir animações.
- Dashboard do Food Truck, "Categorias no período": percentual dentro de cada cor da barra (à esquerda) e o nome da categoria com a quantidade logo abaixo da cor, ocupando menos espaço.
- Dashboard do Food Truck: o texto no centro da rosca "Reservas do mês" (antes "agendamentos", que saía do círculo) passa a ser "reservas"; textos longos no centro das roscas se ajustam ao círculo.
- Agenda do Food Truck (dia selecionado): quadros "Fila de espera" e "Cancelamentos e faltas" um embaixo do outro, cada um na largura toda.
- Dashboard do Food Truck em tela única: as abas "Panorama", "Evolução" e "Desempenho" viram uma só tela, no mesmo visual moderno e animado. Nova seção "Evolução e desempenho" com colunas empilhadas por mês (confirmados, aguardando, cancelados e marcação de faltas) que crescem ao abrir, anel da taxa de confirmação, barra de categorias no período e total de faltas; filtro de período no topo da seção; tabela mês a mês recolhida em "Ver tabela mês a mês".
- Dashboard do Food Truck (tela inicial da administração) em visual moderno (referência criada no Canva): cartões brancos com ícone e faixa de cor, números que contam ao abrir a tela e gráficos que se desenham em movimento (respeita a opção do sistema de reduzir animações). Infográficos: linha de tendência dos últimos 12 meses no total do mês; barra de participação (%) em Confirmados, Aguardando e Cancelados; no Panorama, roscas de fornecedores por categoria e de reservas do mês por situação (com links) e anel de documentação. SVG próprio, sem nova dependência (`app/admin/food-truck/infograficos.tsx`).
- Ficha do fornecedor (administração), quadro "Cadastro": mesma ordem e mesmos títulos da ficha que o fornecedor vê no portal (Nome do Food Truck, E-mail, Categoria, WhatsApp, Tipos de comida, Cardápio, Responsável, Endereço, veículo em quatro campos, Placa, Documento, Início e Término do atendimento, Instagram, divulgação do WhatsApp, Formas de pagamento). Os dados só da administração ficam abaixo, em "Dados da administração".
- Foto do perfil em todas as telas (Meu perfil de todos os perfis, ficha do Food Truck e ficha do fornecedor na administração): opções no lápis sobre a foto, no lugar dos botões. Remover pede confirmação.
- Ficha do fornecedor (administração): os botões "Trocar foto", "Editar / recortar" e "Remover foto" dão lugar ao lápis sobre a foto, como no portal do Food Truck; as opções aparecem ao tocar no lápis.
- Botão de olho para mostrar/ocultar a senha em todos os campos de senha (login, redefinição, nova senha, cadastro, Meu perfil e ficha do Food Truck), no lugar da caixa "Mostrar senha". Componente único `src/site/input-senha.tsx`.
- Senha (todos os perfis): mínimo de 6 caracteres, com ao menos uma letra e um número (antes: mínimo de 8, de qualquer tipo). Vale para cadastro, troca, redefinição e senha temporária; regra única em `src/identidade/politica_senha.ts`. Senhas atuais continuam valendo; a regra se aplica na próxima troca.
- Ficha do Food Truck: botão "Trocar e-mail" ao lado de "Trocar senha". O fornecedor troca o próprio e-mail de acesso informando o novo e-mail (duas vezes) e a senha atual; a troca encerra as sessões, invalida links de redefinição pendentes, avisa o e-mail anterior e fica na auditoria. A tela de login mostra o aviso da troca de senha e de e-mail.
- Ficha do Food Truck: o cardápio pode ser informado por link ou anexado em PDF (até 5 MB). O PDF ganha um link público (`/cardapio/<token assinado>`) que abre no navegador; com PDF anexado, a Agenda Oficial mostra o PDF no lugar do link. A administração vê os dois na ficha do fornecedor. Migração `0117` (só inclui colunas).
- Ficha do Food Truck: a caixa "Excluir documento anexado ao salvar" fica com tamanho normal e alinhada à esquerda, junto do texto.
- Food Truck, "Tipos de comida": novas opções (Curau, Linguiça artesanal, Queijos, Vinhos, Cervejas artesanais, Cafés, Pães, Tapioca, Churros, Caldos e sopas, Massas, Frutos do mar, Comida árabe, mexicana, nordestina e mineira, Chocolates, Empanadas, Frios e embutidos, Mel e produtos naturais). Lista em ordem alfabética, com "Outros" por último. Seleções já gravadas não mudam.
- Vagas fixas: na coluna Horário, a palavra "Padrão" dá lugar ao horário da Parametrização (hoje 18:00 às 22:00).
- Botão "Central do Food Truck" passa a se chamar "Food Truck", com ícone de food truck; o título da tela acompanha o novo nome.
- Título de cada tela igual ao nome do botão do menu que a abre (título da página e da aba do navegador): Agenda, Agendamento, Biblioteca, Controle, Controle de estoque, Meu perfil (Food Truck), Perfis e acessos, Reservas, Setor de Obras, Unidades e Verificação de posse. O subitem "Agendar visita" do portal passa a se chamar "Agendamento", como no menu do Food Truck.
- Agenda Oficial: calendário do mês maior e mais legível (quadro de 440 px, números dos dias, bolinhas, contagens e legenda maiores).
- Ajustes de layout: horários da Agenda sempre em horas e minutos (sem segundos); "Sair" fixo no rodapé do menu lateral, separado da navegação por uma linha; menu lateral um pouco mais largo (276 px) para "Central do Food Truck" caber em uma linha.
- Caixa de busca do cabeçalho retirada, por enquanto, de todas as telas logadas (Administração, Gestor do sistema, portal do morador e Food Truck). Os componentes de busca continuam no código para voltar depois.
- Links dos e-mails na homologação: o endereço do site passa a ser calculado em um só lugar (`src/site/url_publica.ts`). Em pré-visualização vale o endereço da própria pré-visualização (VERCEL_URL), e não mais o da produção — antes um teste de lembrete do Food Truck mandava o fornecedor para goldenpark.eco.br, onde o link assinado nem funciona, por ter sido gerado com outra chave de cifra.
- Documento de posse e de aluguel: passa a aparecer na ficha da unidade (faz parte da informação da unidade), com o protocolo, a condição (proprietário ou inquilino), o contrato enviado e a situação da verificação. O item do menu continua, renomeado para "Verificação de posse", porque é a fila de pedidos aguardando a administradora, e não o arquivo de uma unidade. O Início da administração passa a mostrar quantos pedidos aguardam verificação.
- "Sair" passa do menu da foto de perfil (cabeçalho) para o menu lateral, como último item, em todos os perfis, no mesmo padrão do Food Truck. A conta no cabeçalho mantém "Meu perfil" onde já existia; na Administração, sem outras opções, mostra só nome e foto.
- Ação "Preparar homologação": a trava que recusa o banco de produção apontava para `ep-aged-pond-bedrpx46`, endpoint que não existe neste projeto; passa a apontar para o endpoint real da produção (`ep-plain-night-bejfgrap`). Sem essa correção a proteção não teria efeito algum.
- Dados fictícios de homologação (`scripts/demo_sintetico.ts`): a conta de demonstração passa a receber também o papel "Gestor do sistema" (o vínculo do papel grava também `organizacao_id`, exigido pela tabela `identidade.participacao_papeis`). Sem ele, a ação "Preparar homologação" parava em "Sem permissão: unidades.dados", porque cadastrar unidade exige `unidades.dados` e vincular perfis exige `usuarios.gerenciar`, permissões que o papel "Administrador" não tem. Nenhuma permissão de produção foi alterada.
- Homologação: ramo `homologacao` no Neon (sem dados reais) e ação manual "Preparar homologação" no GitHub (zera só esse banco, aplica as migrações e cria dados fictícios; recusa a produção).
- Colaboração ChatGPT + Claude Code: AGENTS.md com regras comuns; documentos de projeto em `docs/` (regras de negócio, status, homologação, pendências, registro de atividades e avaliação da integração com a OpenAI). `ARQUITETURA.md` e `CHANGELOG.md` passam para `docs/`. Nenhum código ou regra alterado.
- Lembrete do Food Truck por e-mail: uma só família de fonte (Arial/Helvetica) em todo o e-mail; o nome do food truck deixa de usar fonte e cor diferentes, ficando só em negrito.
- Lembrete de confirmação do Food Truck com template institucional próprio (`src/servicos/email_lembrete.ts`): logo oficial centralizada, título e subtítulo, card com a logomarca do fornecedor (ou iniciais), data, horário, nome e situação; botões "Confirmar presença" (verde #1E3B2C) e "Cancelar visita" (vermelho #B91C1C) lado a lado no computador e empilhados no celular; faixa dourada com o prazo da Parametrização; orientações e penalidades montadas a partir da Parametrização; botão "Abrir o Portal do Food Truck"; rodapé verde com linha dourada. Tabelas e estilos em linha, largura até 640 px, sem scripts, imagens HTTPS com texto alternativo. A marca de teste só aparece no e-mail de teste. Logomarca do fornecedor servida por link assinado só de imagem (`/visita-food-truck/foto/<token>`, 30 dias).
- E-mail de teste da Parametrização: se o destinatário for fornecedor com visita ainda não confirmada hoje, o teste traz os botões reais de confirmar/cancelar dessa visita.
- Ficha do fornecedor (administração): mostra e permite editar os dados de divulgação da ficha do portal: Instagram, formas de pagamento, encomendas antecipadas, entrega nas residências, observação e autorização para divulgar o WhatsApp. Alterações vão para a auditoria.
- Lembrete do Food Truck por e-mail: botões "Confirmar presença" e "Não vou poder ir". Cada botão leva a uma página do site (sem login) com os dados da visita e um botão final; só esse clique confirma ou cancela (leitores de e-mail que abrem links sozinhos não alteram nada). Link assinado, exclusivo da visita e da ação, válido até a hora limite do dia; mesmas regras de prazo do portal; cancelamento remove o evento da agenda e chama a fila; auditoria registra "por e-mail". Sem migração de banco.
- Ficha do fornecedor (administração), "Editar ficha a pedido do fornecedor": o endereço passa a ser CEP (máscara 00000-000) + Rua, Número, Bairro e Cidade. Ao completar o 8º dígito do CEP, rua, bairro e cidade são preenchidos pelo ViaCEP e o cursor vai para Número. Gravado no mesmo formato da ficha do portal. O campo de CEP virou componente compartilhado (`src/site/campo-cep.tsx`).
- Portal do morador (Início, Unidade, Notificações, Histórico, Serviços, Documentos, Eventos): sem sessão, leva ao login e volta para a tela pedida, em vez de "404".
- Portal do Food Truck: sem sessão (ex.: link do e-mail aberto no celular), as telas Início, Agendamento, Histórico e Ficha levam ao login e voltam para a tela pedida, em vez de mostrar "404".
- E-mails do Food Truck (lembrete, vaga aberta na fila, falta, aprovação/correção do cadastro e teste) passam a ir também em versão visual: cabeçalho verde com a logo do Golden Park, faixa dourada, título, texto e botão "Abrir o portal do Food Truck". O texto simples segue junto como alternativa. Logo leve em `public/marca/logo-email.png`. Outros módulos não mudam.
- Parametrização do Food Truck: quadro "E-mail de teste". Envia o lembrete de confirmação (o mesmo das 10h, marcado como [TESTE]) pelo canal real de e-mail do sistema, com o remetente oficial, para o endereço informado. Exige `food_truck.gerenciar`, não mexe em agendamentos e fica na auditoria. O texto do lembrete passa a vir de uma função única (`avisoLembrete`).
- Calendário de vagas: legenda afastada dos dias (14 px).
- Calendário de vagas: sai a linha "Vagas por dia: …"; a bolinha de "Minha visita" vai para o canto inferior direito do dia.
- Barras de disponibilidade/ocupação do Food Truck mais altas para leitura (18 px nas barras por categoria do portal; 14 px na barra de ocupação da Central).
- Portal do fornecedor, próximos agendamentos: o horário abaixo da data passa a ser o da própria visita (agendamento ou ficha); sem horário próprio, vale a faixa da Parametrização.
- Portal do fornecedor, Início: botões Confirmado/Cancelar encostados na margem direita do quadro (a linha não fica mais limitada a 75 caracteres) e foto de perfil maior (96 px; 68 px no celular).
- Portal do fornecedor, Início: foto de perfil no canto superior direito, alinhada ao título (sem foto, iniciais); clicar abre a ficha.
- Portal do fornecedor: tela Início no mesmo padrão da Central (título com o nome do food truck e linha dourada, saudação e data em linha discreta). Item de menu "Agenda" passa a se chamar "Agendamento".
- Lista de fornecedores: botões "Filtrar", "Limpar" e "Novo fornecedor" com a mesma altura das listas suspensas (44 px).
- Lista de fornecedores: foto de perfil (ou iniciais) à esquerda, com nome e categoria centralizados ao lado. As fotos vêm de uma consulta só e carregam sob demanda.
- Aba "Início" da Central do Food: mesmo padrão visual das demais abas (título "Central do Food Truck" com linha, abas logo abaixo e saudação com a data em uma linha discreta).
- Central do Food, quadro do dia: o horário sai do cabeçalho (cada food truck tem o seu) e passa a aparecer em cada card, abaixo do nome; o detalhe da visita também mostra o horário do próprio fornecedor. Sem horário próprio, vale a faixa da Parametrização.
- Central do Food, detalhe da visita: botões de ação com a mesma largura, dividindo o quadro de margem a margem, lado a lado também no celular (texto quebra dentro do botão).
- Ficha do fornecedor na Central: o envio de foto pela administração passa a usar o editor do perfil (`EditorFotoPerfil`): escolher, aproximar, arrastar para enquadrar e salvar; também editar/recortar a foto atual e remover.
- Ficha do fornecedor na Central: cabeçalho de identidade com a foto de perfil (ou logomarca; sem foto, iniciais), nome, categoria e responsável. A administração pode adicionar, trocar ou remover a foto a pedido do fornecedor (JPEG, PNG ou WebP até 5 MB, conferidos pelo conteúdo; auditado).
- Ficha do fornecedor na Central: "Editar ficha a pedido do fornecedor". A administração (`food_truck.gerenciar`) altera nome, categoria, responsável, WhatsApp, veículo, placa, horário, descrição e cardápio; endereço e CPF só com `food_truck.documentos`. Não muda a análise nem o aceite do regulamento. Auditoria registra quem alterou e quais campos (sem os valores pessoais).
- Central do Food, quadro do dia (refatoração visual): cabeçalho com data e horário em uma linha; resumo "Ocupação das vagas" (ocupadas/total, barra de progresso e selo "Agenda completa" ou vagas disponíveis); um card por vaga com categoria e número, foto de perfil do fornecedor (circular, sem cortar; sem foto, iniciais), nome comercial e status com ícone (Confirmada, Pendente de confirmação, Disponível, Cancelada). Fila de espera abaixo, com quantidade, posição, foto, nome, categoria e status. Foto servida por rota própria que exige `food_truck.gerenciar` e só atende fornecedores da organização. Sem mudança de banco, regras ou Google Agenda.
- Central do Food, quadro do dia: reorganizado por vaga. Em cada categoria: nome da categoria, "Vaga 01", a barra (verde viva = disponível, amarela viva = ocupada, azul = reservada pela fila), o nome do food truck logo abaixo e a situação com bolinha colorida (ex.: "Confirmada").
- Food Truck: horário de atendimento a critério do fornecedor. Na ficha do portal ele informa início e término, dentro da faixa permitida da Parametrização. O horário vai para as visitas que marcar (agenda da associação, lembrete por e-mail) e aparece na ficha da administração. Sem horário próprio, vale a faixa. Migração 0107.
- Parametrização do Food Truck: as regras de agendamento passam a ser alteradas pela administração do Food Truck (`food_truck.gerenciar`), não só pelo Gestor do sistema. Continua auditado.
- Calendário de vagas do Food Truck (Central e portal): cores fortes e de leitura imediata. Verde sólido = disponível, amarelo = parcial, vermelho = lotado; indisponível segue cinza claro. Tema escuro regenerado.
- Central do Food: título da tela passa a "Central do Food Truck".
- Fila de espera do Food Truck: só é chamada (e avisada por e-mail) quando há cancelamento. A falta automática na hora limite não convoca mais a fila.
- Administrativo: o "Início" sai do menu lateral e vira a primeira aba da Central do Food, à esquerda de "Agendamentos". Continua sendo a tela de entrada; no menu, "Central do Food" fica destacado nela. O Gestor do sistema mantém o menu completo.
- Fornecedores de Food Truck: situação "Inativo" quando não há agendamento nos últimos 90 dias (quem nunca agendou conta da data do cadastro). Só etiqueta: pode agendar e volta a ativo sozinho. Filtro "Frequência" na lista; o indicador da Central passa a contar só os ativos.
- Central do Food: a aba "Visão geral e agenda" passa a se chamar "Agendamentos".
- Ficha do fornecedor: quadro "Excluir fornecedor", só para quem não tem histórico (visitas, fila ou vaga fixa). Apaga a ficha, encerra o acesso e registra na auditoria. Migração 0106 (permissão de exclusão da ficha para a aplicação).
- Central do Food → Fornecedores: botão "Novo fornecedor". A Administração cadastra nome fantasia, categoria, e-mail de login, WhatsApp e, se quiser, responsável e descrição. A conta é criada só com o papel de fornecedor, a ficha entra "Em análise" e a senha temporária é gerada depois, na ficha ("Acesso ao portal"). Exige `food_truck.gerenciar`, validado no servidor e auditado.
- Menu do Gestor do sistema: "Início" fixado no topo e demais itens em ordem alfabética (regra 17).
- Segurança: cabeçalhos HTTP (CSP, HSTS, anti-clickjacking, noindex e no-store nas áreas logadas).

## Unidades — proprietários e importação da lista de membros
- Nova tabela de proprietários da unidade (vários por unidade), com CPF cifrado no servidor e só os 2 últimos dígitos visíveis. Migração 0105.
- Unidades → "Importar proprietários (lista de membros)": CSV com Nome; CPF; Unidade(s); E-mail; Telefone. Converte "A 01" em "A-1", aceita várias unidades na mesma célula, valida o CPF e mostra prévia só com as pendências (unidade inexistente, CPF inválido). Reimportar não duplica. Exige `unidades.dados`.
- Ficha da unidade ganha o quadro "Proprietários".

## Menu — Central do Food
- O botão do menu do Administrativo passa a se chamar "Central do Food".

## Fornecedor — acesso ao portal na ficha
- A ficha do fornecedor na Central ganha o quadro "Acesso ao portal": trocar o e-mail de login e gerar a senha temporária, com as mesmas regras de Perfis e acessos (validadas no servidor).

## Fornecedores — etiqueta do cadastro
- Início do Administrativo: a linha da data não mostra mais "Golden Park Ecolazer Residence".
- "Em análise" (e demais situações) em etiqueta quadrada de cantos arredondados, amarela quando em análise, alinhada à esquerda com "Dados incompletos" e "Documento pendente".

## Food Truck — confirmação de presença a partir de uma data
- Menu do Administrativo: "Food truck" passa a se chamar "Central do Food Truck".
- Parametrização ganha "Confirmação de presença vale a partir de". Antes dessa data não há lembrete, falta automática nem falta pendente de tratamento. Migração 0104.
- Comparecimento: botão verde "Confirmar presença" ao lado de "Registrar falta"; a visita vai para "Realizada". A situação aparece em etiqueta quadrada de cantos arredondados (amarela quando aguarda tratamento).

## Food Truck — vagas fixas semanais e horário próprio
- Nova área "Vagas fixas" na Central de Food Trucks: reserva o mesmo dia da semana para um fornecedor, com horário próprio opcional (ex.: Cido 10h–20h30, Cícero 14h–18h).
- A rotina diária marca as visitas das próximas 8 semanas, já confirmadas; data cancelada pelo fornecedor não é marcada de novo. Com evento recorrente do Google, a visita é ligada à ocorrência do dia.
- A agenda do Administrativo mostra o horário próprio da visita. Migração 0103.
## Food Truck — Confirmar ao lado de Cancelar
- Em "Próximos agendamentos", botão verde "Confirmar" ao lado do vermelho "Cancelar". Fica desabilitado até a véspera e vira "Confirmado" depois de confirmada a presença.

## E-mail da associação configurado
- Envio pelo Resend com o domínio goldenpark.eco.br verificado (DKIM, SPF e DMARC no Registro.br). Remetente: nao-responda@goldenpark.eco.br; avisos internos para adm@goldenpark.eco.br.

## Perfis e acessos — Administrativo edita
- O Administrativo (permissão de gerenciar usuários) pode editar nome e e-mail e gerar senha temporária. A conta do Gestor do sistema continua editável só por outro Gestor.

## Agenda — sem lançamento duplicado de food truck
- Na agenda do Administrativo, o evento do Google já ligado a uma visita de food truck não aparece mais repetido: fica só a visita do sistema.
- O card da visita usa o mesmo título publicado no Google (emoji + nome do food truck).
- Enquanto o portal não for lançado oficialmente, a descrição dos eventos publicados não cita o Portal Golden Park (`PORTAL_DIVULGADO = false`).

## Agendar — botões da minha visita
- Food Truck (agendar): "Minha visita confirmada" (verde) e "Cancelar visita" (vermelho) lado a lado, metade da largura cada.
- Vagas do dia: a palavra "Confirmado" virou bolinha colorida — verde confirmado, amarela aguardando confirmação, vermelha cancelado, azul fila de espera (com o nome do food truck). Legenda abaixo dos grupos; quem aguarda na fila aparece listado como "Fila".

## Ficha do Food truck — telefone formatado
- Campo "Número de telefone (WhatsApp)" formata enquanto digita (ex.: 17 9 96022503) e a ficha mostra no mesmo formato; o servidor continua guardando só os números.
- Responsável: linha 1 Nome (2/3) e CPF (1/3); linha 2 CEP (1/4), Rua (2/4) e Número (1/4); linha 3 Bairro e Cidade (1/2 cada). O CEP busca o endereço assim que tem 8 dígitos e preenche Rua, Bairro e Cidade.

## Ficha do Food truck — grade dos quadros
- Rótulos alinhados à margem esquerda das caixas (o padrão de listas de marcar centralizava). Campos na largura do quadro.
- Responsável: Nome (2/3) e CPF (1/3) na primeira linha; CEP e Rua; Número, Bairro e Cidade.
- Novo quadro Veículo: Tipo e Marca; Modelo, Cor e Placa na mesma linha (1/3 cada).

## Ficha do Food truck — textos à esquerda
- Rótulos e textos dos quadros (Identificação, Divulgação, Responsável) alinhados à esquerda.
- Quadros "Identificação" e "Responsável" em duas colunas (corrige conflito de nome de classe com os cartões da central), reduzindo a altura da tela.
- Divulgação: o campo "Observação sobre encomendas e entrega" vai até a margem direita do quadro.

## Ficha do Food truck — grupos no formulário
- Sai o campo "Especialidade" (já existe "O que vende"; a agenda usa "O que vende" para o emoji).
- Campos agrupados como na Divulgação: "Identificação do Food Truck" e "Responsável" (com "Nome" e "CPF", sem "do responsável").

## Ficha do Food truck — ficha única
- Ao editar, o formulário entra no lugar dos dados (sem repetir o nome do food truck) e os botões ficam no final da ficha.
- Botões: Salvar em azul; Trocar senha em amarelo (dourado).

## Agendar visita — instrução maior
- "Selecione a data pretendida" passa a 1,5rem.
## Ficha do Food truck — botões e quadro de senha
- Ao clicar em "Editar dados", o botão vira "Salvar" (verde, salva a ficha), com "Cancelar" (vermelho) e "Trocar senha" (dourado) ao lado.
- O quadro "Trocar senha" deixa de cortar os campos.

## Food truck — ciência das regras no agendamento
- Sai o link do regulamento da ficha de cadastro.
- Antes de "Confirmar agendamento", é obrigatório marcar "Estou ciente das regras e políticas para agendamento de visitas" (com link para o regulamento); o servidor também confere.
- Ficha do Food Truck: "Trocar senha" (vermelho) ao lado de "Editar dados" (amarelo); abre o quadro "Trocar senha" (antes "Alterar senha"). Sai o link "Senha e dados da conta".

## Fichas de cadastro — respostas em caixas de texto
- Na ficha do Food Truck e na Ficha de cadastro dos demais perfis, cada resposta aparece dentro de uma caixa de texto (só leitura), com o rótulo ao lado (embaixo no celular).

## Ficha do Food truck — Editar dados compacto
- "Editar dados" com o mesmo tamanho do botão "Trocar senha" (sem ocupar a largura toda); "Cancelar" em vermelho, do mesmo tamanho, ao lado.

## Ficha de cadastro com foto do perfil (todos os perfis)
- Regra 19: "Meu perfil" abre sempre a ficha de cadastro do perfil. A tela /meu-perfil passa a se chamar "Ficha de cadastro"; no Fornecedor Food truck, a ficha do Food Truck.
- Novo editor de foto dentro da ficha: adicionar, trocar, editar/recortar (arrastar e aproximar, recorte quadrado) e remover; a ficha do Food Truck ganha também o link "Senha e dados da conta".

## Foto do perfil no cabeçalho
- A foto adicionada em Meu perfil aparece no círculo da conta, no canto superior direito de todas as telas logadas (sem foto, continuam as iniciais).

## Ficha do Food truck — Editar dados no padrão do Trocar senha
- O botão "Editar dados" usa o mesmo estilo do botão "Trocar senha" (botao-verde).

## Ficha do Food truck — Editar dados
- "Editar dados" vira botão no padrão de "Salvar ficha"; ao abrir, aparece "Cancelar" em vermelho ao lado, ambos na largura da ficha.

## Ficha do Food truck — documento anexado
- Texto do documento de identificação justificado na largura da ficha; "Escolher arquivo" e "Excluir documento anexado" lado a lado, do mesmo tamanho; excluir em vermelho.

## Agendar visita — dica na largura da agenda
- Corrige a largura da dica (limite global de 75ch em parágrafos), que passa a acompanhar a agenda inteira.

## Agendar visita — dica justificada
- A dica "Toque em um dia do calendário…" fica justificada, com as margens alinhadas à agenda.
- Ficha de cadastro (e demais listas em quadro): as linhas ocupam toda a largura, alinhadas às margens do quadro.

## Ficha de cadastro do Food truck
- Título "Ficha de cadastro"; e-mail cadastrado logo após o nome; CPF exibido como 286.***.***-55; link do regulamento alinhado à margem esquerda da ficha.
- Meu perfil: a nota "Ao trocar, você sai de todos os dispositivos…" fica ao lado direito do botão "Trocar senha".

## Food truck — nome do food truck; título da área maior
- Nome da área ao lado da logomarca maior em todas as telas.
- Fornecedor Food truck: saudação e menu da conta (canto superior direito) usam o nome do food truck da ficha.

## Calendário do Food truck — sem horário
- A linha abaixo do calendário passa a mostrar só as vagas por dia (sai "Visitas das …").

## Agendar visita — faixa do dia sem horário
- A faixa da data escolhida mostra só o dia da semana e a data (sai "Atendimento das …").

## Food truck — "Cadastro atualizado"
- Ao salvar alterações numa ficha que já existia, o Início mostra "Cadastro atualizado" (sem a frase "Ficha salva. Agora escolha a data da visita."). O primeiro envio continua como "Cadastro enviado".
- Agendar visita: legenda distribuída por toda a largura da agenda e informação de horário alinhada à esquerda.

## Menu lateral sem "Buscar no menu"
- A caixa de busca do menu lateral sai dos perfis Administrativo e Fornecedor Food truck (o Gestor do sistema mantém).

## Início do Food truck — sem link de histórico
- Sai "Ver histórico de visitas" do Início; o histórico fica no menu lateral.
- Agendar visita: "Confirmar agendamento" (azul) e "Cancelar" (vermelho) lado a lado, ocupando toda a largura do quadro.

## Agendar visita (Food truck) simplificado
- Saem a barra "Agendar visita" e a "Categoria cadastrada" do topo; entra a instrução "Selecione a data pretendida".
- Com a data escolhida e vaga livre: botões "Confirmar agendamento" (agenda direto) e "Cancelar" em vermelho (limpa a escolha).

## Início do Fornecedor Food truck — cores
- Sai "Golden Park Ecolazer Residence" da linha da data. Indicadores com cor: visitas agendadas em verde, faltas em vermelho, em espera em amarelo.

## Início do Fornecedor Food truck
- Saudação no padrão do Administrativo (saudação + nome, dia e data); sai a frase "Gerencie seu cadastro...".
- Sai o calendário do mês do Início (continua em Agendar visita); ficam os indicadores e os próximos agendamentos.

## Cabeçalho padrão em todas as telas
- Telas sem a busca do topo (ex.: Fornecedor Food truck) mantêm o mesmo cabeçalho do Administrativo: logomarca e área à esquerda, conta (avatar, nome e menu) alinhada à direita.

## Menu lateral igual em todas as telas do login administrativo
- Contas da administração veem o mesmo menu lateral do Início em todas as telas logadas (inclusive Meu perfil).
- "Food truck" entra no menu da administração (antes "Controle de Food Trucks") e sai o botão "Abrir a gestão de Food Trucks" do Início.

## Perfis e acessos — e-mail que já tinha conta
- Ao incluir um e-mail que já tinha conta (ex.: acesso excluído e incluído de novo), a tela avisa que nenhuma senha foi gerada e indica "Gerar senha temporária" na ficha da pessoa.
- A lista de perfis passa a se atualizar logo após o cadastro.
- O botão do olho mostra a ficha completa da pessoa: nome, e-mail, perfis, situação, data de inclusão, unidades vinculadas (com link) e, para fornecedor Food truck, link para a ficha do fornecedor.

## Início do Administrativo — só Food Trucks
- Primeiro módulo em implantação: o Início da administração mostra só a saudação e o painel de controle dos Food Trucks (fornecedores, visitas agendadas, fila e faltas pendentes, com link para a gestão completa). Os demais quadros voltam ao ligar `OUTROS_MODULOS_NO_INICIO`.

## Menu do Administrativo reduzido
- Por enquanto, o menu lateral das contas da administração mostra só Início, Agenda e Perfis e acessos (`MENU_ADMINISTRATIVO_LIBERADO`). O Gestor do sistema mantém o menu completo. As outras telas continuam existindo e protegidas por permissão.

## Perfil "Fornecedor Food truck"
- O perfil "Food truck" passa a se chamar "Fornecedor Food truck" em Perfis e acessos (migração 0102; código e permissões iguais).
## Busca do menu — Enter abre o resultado
- Na caixa "Buscar no menu", Enter abre o primeiro item encontrado (antes só filtrava a lista).

## Menu lateral em ordem alfabética
- Regra para todos os perfis: os itens do menu lateral aparecem em ordem alfabética (a tela inicial do perfil fica no topo).

## Painel só com ícones; menu "Início"
- A lista de ocorrências sai do painel inicial e passa para /admin/ocorrencias (novo item "Ocorrências" no menu). Os cartões do painel levam à lista já filtrada.
- No menu lateral, "Visão geral" passa a se chamar "Início".

## Movimentação de unidades
- "Aviso de saída" fica só no menu do morador; sai do menu de quem tem acesso à administração.
- O painel administrativo ganha o quadro "Movimentação de unidades", com os ícones "Aviso de saída" e "Autorização de mudança" (levam aos pedidos em Serviços online).

## Menu — Cadastros
- Nova tela "Cadastros" (/admin/cadastros): escolhe a unidade num dropdown e mostra a ficha de cadastro dela (permissão cadastro.gerenciar).
- Para quem gerencia cadastros, "Cadastros" substitui "Minha unidade" no menu lateral. Moradores continuam com "Minha unidade".
- "Meu cadastro" sai do menu lateral do Food Truck.

## Tela inicial da administração = painel administrativo
- Contas da administração que entram em /portal vão para o painel administrativo (/admin/painel), o mesmo dashboard do Gestor do sistema, com saudação, dia e data.

## Conta, senha e tela inicial
- "Meu perfil" leva sempre à tela de perfil de quem está logado (/meu-perfil), inclusive nas contas de Food Truck.
- O menu da conta fecha ao clicar fora dele, com Esc ou ao trocar de página.
- Senha mínima passa de 12 para 8 caracteres.
- Nas contas da administração, o cabeçalho mostra "Administrativo" em vez de "Portal".
- A tela inicial das contas da administração não mostra mais os quadros "Administração" e "Acesso rápido" (o menu lateral já dá acesso).

## Menu lateral — fundo branco
- O menu lateral da administração volta ao fundo branco como padrão (bordas e sombra leves, item ativo em verde-escuro com destaque dourado). Tema escuro regenerado.

## Menu — Controle de Food Trucks
- No menu da administração, "Food Trucks" passa a se chamar "Controle de Food Trucks".

## Food Truck — e-mail na ficha do fornecedor
- A ficha do fornecedor na administração mostra o e-mail cadastrado da conta (com link para escrever).

## Configurações — aba Conteúdo do site
- "Conteúdo do site" sai do menu lateral e vira uma aba dentro de Configurações (abas "Configurações gerais" e "Conteúdo do site"). Novo endereço: /admin/configuracoes/conteudo; o antigo /admin/conteudo redireciona.

## Visão geral — ocorrências dentro do painel
- A página Ocorrências sai do menu: a lista única de ocorrências (filtros, busca e paginação) fica na Visão geral, abaixo dos indicadores, no lugar da antiga "Fila de atendimento". Os indicadores filtram a lista. Endereços antigos (/admin/solicitacoes, /admin/ocorrencias) levam à Visão geral.

## Ocorrências — lista única
- Sai o quadro separado "Reclamações, sugestões e pedidos dos moradores": tudo fica na mesma lista de Ocorrências, com os tipos Reclamação, Sugestão, Pedido de manutenção e Elogio no filtro, ao lado de Autorização de mudança e Comunicado de saída. A unidade é a de quem registrou.
- Nova situação "Respondida" e tela de detalhe /admin/servicos/ocorrencia/[id] para responder.
- O painel administrativo (indicadores e fila de atendimento) passa a contar também as ocorrências dos moradores para quem as responde.

## Agenda — mesma cor do Google Agenda
- Os eventos da agenda da administração aparecem com a cor que têm no Google Agenda: visitas de Food Truck pela cor do evento publicado, eventos lançados à mão pela cor escolhida no Google, e os demais pela identidade visual configurada. Sem cor própria, vale a cor padrão da tela.

## Biblioteca — leitura por perfil em tabela
- A tela de leitura por perfil virou uma tabela com cabeçalho verde, linhas alternadas, primeira coluna fixa ao rolar e caixas de seleção maiores (22 px, com área de clique ampliada).

## Administração — Ocorrências unificadas e nomes do menu
- "Solicitações" passa a se chamar "Ocorrências" e reúne, na mesma tela, a lista de serviços online e a fila de reclamações, sugestões e pedidos dos moradores (com resposta). A janela "Ocorrências" antiga sai do menu; o endereço /admin/ocorrencias leva à nova tela.
- A tela abre para quem tem `servicos.decidir` ou `ocorrencias.administrar`; cada parte continua exigindo a sua permissão no servidor.
- Menu: "Obras" vira "Setor de Obras" e "Estoque" vira "Controle de estoque".

## Painel administrativo — sem a agenda do dia
- O quadro "Agenda do dia" sai da Visão geral; a agenda fica só no menu Agenda. A fila de atendimento passa a ocupar a largura toda.

## Perfis e acessos — recadastrar pessoa excluída
- Quem teve o perfil excluído pode ser cadastrado de novo: o vínculo é reaberto com os papéis escolhidos (antes aparecia "Esta pessoa já faz parte da organização"). O histórico continua na auditoria.

## Perfis e acessos — janela "Ver perfil" sem corte
- O quadro da lista deixa de cortar a janela de perfil (e a de exclusão) quando ela está aberta, inclusive na última pessoa da lista.

## Meu perfil — foto do perfil
- Nova seção "Foto do perfil": enviar, trocar ou remover a foto (JPEG, PNG ou WebP, até 5 MB, tipo conferido pelo conteúdo). Sem foto, mostra as iniciais.
- Migração 0101: colunas `foto_perfil` e `foto_perfil_tipo` em `identidade.usuarios`. O papel de plataforma continua sem acesso. Envio e remoção ficam na auditoria.

## Agenda Oficial — cor padrão da agenda e ajustes visuais
- O seletor de cores ganhou "Cor padrão da agenda": o evento vai ao Google sem cor própria e usa a cor da agenda. Migração 0100 (código interno '0').
- O seletor agora é controlado: a pré-visualização muda na hora e, após salvar, mostra a cor gravada.
- A agenda da administração também mostra, só para consulta, os eventos lançados direto no Google Agenda.
- Aviso de conclusão alinhado à margem esquerda; botão "Desfazer esta padronização" com texto visível.

## Agenda Oficial — vínculo de eventos existentes pelo telefone
- Na padronização dos eventos já lançados no Google Agenda, quando o título não traz o nome do fornecedor, o sistema procura o telefone (WhatsApp) cadastrado no título ou na descrição do evento. O vínculo só vale quando o telefone aponta para um único fornecedor. Aceita +55, espaços, traços, parênteses e número sem o 9.
- Ordem: vínculo do portal → nome → telefone → emoji → restaurante → Associação. Continua mudando só a cor.

## Food Truck (portal) — confirmar o agendamento direto no dia
- Ao tocar num dia com vaga, o quadro do dia mostra data, horário e o botão "Confirmar agendamento" (envio único, bloqueado enquanto processa). As regras continuam validadas no servidor.
- Saem da página inicial os botões "Agendar nova visita" e "Histórico" (o histórico está no menu lateral).

## Perfil Food Truck — só a própria área
- Menu lateral do fornecedor: Visão geral, Agenda (agendar visita) e Histórico de visitas. O cadastro fica no menu da conta (iniciais), sem a busca do morador.
- Minha unidade, Encomendas, Aviso de saída e Reservas passam a exigir permissão do portal (antes apareciam para qualquer conta; as páginas já bloqueavam no servidor).
- Migração 0099: o papel Food truck deixa de ver a agenda da associação (`agenda.ver`).

## Central de Food Trucks — mais compacta no celular
- Título menor, áreas do módulo em uma linha com rolagem lateral e indicadores em cartões baixos (número abaixo do título), só em telas pequenas.
## Ficha da unidade — ficha completa para cônjuge e dependentes; CEP com teclado numérico
- Cônjuge: nome, CPF (digitado duas vezes), nascimento, sexo, telefone e e-mail. Dependente: ganha CPF e telefone opcionais. Contato de emergência: e-mail opcional.
- Migração 0098: CPF cifrado de cônjuge e dependentes em `cadastro.dependente_dados` (só os 2 últimos dígitos em claro); CPF não se repete na mesma unidade.
- Perfil dos moradores (sexo e faixa etária) passa a contar o cônjuge.
- Campos de CEP abrem o teclado numérico no celular.
- Menu lateral do portal: "Minha unidade" sempre na segunda posição, logo após o Início.
- Início do morador vira visão geral no padrão do Painel administrativo, só com os dados da própria unidade e conta: indicadores (solicitações em andamento, próximas reservas, ocorrências abertas, ficha em análise), minhas solicitações, próximas reservas, agenda da associação e acesso rápido.

## Menu lateral único em todas as telas (sem barra de rodapé)
- A barra fixa de rodapé (Início, Meu perfil, tema, Sair) foi removida de todas as telas logadas.
- Portal do morador, Food Truck, Restaurante e Meu perfil passam a usar o menu lateral da Administração (no celular, aberto pelo botão ☰), com Meu perfil, tema e Sair no topo. Food Truck e Restaurante ganham seus itens no menu (Agendar visita, Histórico, Meu cadastro; Novo evento, Histórico, Minha ficha).

## Portal — FAQ
- Cartão FAQ como último item do início do portal e tela `/portal/faq` com perguntas que abrem e fecham, separadas por assunto. Exige `portal.acessar`. Textos em `src/site/faq.ts`; sem migração.
- Caixa de busca no início do portal e no FAQ: compara as palavras digitadas com as perguntas e abre a resposta mais provável. Não usa IA nem serviço externo e não guarda o que foi digitado.
- Início do portal do morador e FAQ com a estrutura do Painel administrativo (`LayoutPortal`): menu lateral, barra superior com a busca e cartões. O menu mostra só as áreas liberadas para a conta.
- Pergunta sobre multa e juros fica oculta (`pendente`) até a revisão do jurídico.

## Food Truck — regras editáveis pelo Gestor do sistema
- Parametrização com caixas de seleção: vagas por categoria, horário, limite para confirmar ou cancelar, visitas por semana e por mês, meses de bloqueio e cancelamento das visitas marcadas. Só `sistema.configurar` altera; os demais consultam. Migração 0097 (aplicada em produção).
- Todas as telas, e-mails, faltas, fila e Agenda Oficial leem os valores salvos. Sem nada salvo, valem os padrões anteriores. Mudança de horário atualiza os eventos futuros já publicados.
- Não permite reduzir vagas abaixo do que já está marcado numa data futura. Alterações ficam na auditoria.

## Unidades — dashboard do perfil dos moradores
- A tela `/admin/unidades` mostra total, idade média e barras por sexo e por faixa etária, com quantidade e percentual. Substitui a lista de números anterior. Mesma fonte do `/admin/unidades/perfil`; sem migração.
- Data de nascimento futura passa a contar como cadastro a corrigir, fora dos totais.

## Ficha da unidade — tipos de pessoa
- "Incluir pessoa na ficha" com Proprietário, Morador responsável, Cônjuge, Dependente e Contato de emergência; o formulário mostra só os campos do tipo. Inquilino em quadro próprio.
- Veículos e pets saem dos formulários e do portal do morador até a integração por API. Registros existentes continuam guardados.

## Modo claro e escuro, login do gestor e telas de senha
- Botão de modo claro/escuro na barra superior da administração e na barra inferior do portal. A escolha fica no navegador (cookie `gp-tema`). O site público continua claro.
- `app/tema-escuro.css` é gerado de `globals.css` por `npm run tema-escuro`; um teste acusa quando está desatualizado.
- Depois do login, o Gestor do sistema vai direto para a Visão geral.
- Esqueci minha senha, Redefinir e Criar senha com campos e botões no mesmo padrão da tela Entrar. Campos sem estilo das páginas públicas também seguem o padrão.

## Painel administrativo — indicadores mais diretos
- Ícone e número na mesma linha, com o texto embaixo. Título único "Solicitações" e rótulos curtos (Novas, Em análise, Fora do prazo, Concluídas hoje). Sem prazos cadastrados, o cartão leva a "Definir prazos".
- Botão "Nova solicitação" retirado do painel e da lista. A tela `/admin/solicitacoes/nova` continua no sistema, sem atalho no menu.

## Padrão visual único das telas logadas (referência: Painel administrativo)
- Títulos, faixas, cartões, bordas, sombras, fundo e cores do portal e da administração seguem o painel, pelos tokens `--ds-*`. Botão principal sempre dourado com texto escuro. Campos sem estilo ganham o padrão.
- Início do Gestor do sistema com menu lateral, barra superior e atalhos separados em Administração e Portal. O topo mostra "Gestor do sistema" no lugar de "Administração" e só as iniciais da conta; a logomarca leva ao início do gestor.
- Corrigidos: botão cortado no painel em celular e texto espremido no cartão do Restaurante. Só visual: regras e permissões não mudam.

## Perfil dos moradores
- Nova tela `/admin/unidades/perfil`: moradores por faixa etária (0 a 11, 12 a 17, 18 a 59, 60 ou mais) e por sexo, totais por quadra, cadastros incompletos e unidades sem morador cadastrado.
- Só totais, sem nomes. Quadra com menos de 5 cadastros mostra "menos de 5", sem detalhar, para não expor famílias. Exige `cadastro.gerenciar`, conferido no servidor. Sem migração.
- No cadastro, a opção de sexo não informado passa de "prefiro não opinar" para "prefiro não informar".

## Perfis e permissões — edição pelo Gestor do sistema
- O lápis da lista abre a edição de nome e e-mail de acesso e permite gerar nova senha temporária (mostrada uma vez). Exige `usuarios.gerenciar` e `sistema.configurar`, validados no servidor; os demais perfis não veem o lápis.
- Trocar o e-mail encerra as sessões da pessoa e invalida links de redefinição enviados ao endereço antigo. Tudo registrado na auditoria (sem a senha).

## Design System — nova fonte dos títulos (escolha do proprietário)
- Títulos passam de Cormorant Garamond (serifada) para Inter, a mesma dos textos, em todo o site. Fonte e proporção definidas num só lugar (`--fonte-titulos` e `--ajuste-titulos`).

## Food Truck — calendário do início do portal
- Nome do mês maior. Data selecionada em amarelo com o número visível (antes ficava branco sobre branco).
- Dias com a cor de fundo da legenda (estavam todos brancos). "Minha visita" passa a verde-escuro, para não confundir com a data selecionada.
- Um só botão por vez: com um dia disponível selecionado, aparece "Agendar neste dia"; sem seleção, "Agendar nova visita". Fornecedor bloqueado não vê "Agendar neste dia".

## Food Truck — início do portal sem quadro repetido
- Retirado o quadro "Próxima visita": as visitas ficam só em "Próximos agendamentos".
- Sem visitas, o quadro mostra só "Você não tem visitas marcadas."; o agendamento fica no botão "Agendar nova visita".

## Food Truck — cor do veículo no cadastro
- Campo obrigatório "Cor do veículo", com sugestões e digitação livre (até 30 caracteres). Aparece em Meu cadastro e na ficha da Administração. Fichas antigas ficam sem cor até a próxima edição. Migração 0096 (aplicada em produção).

## Food Truck — confirmação de presença no portal
- Correção: o portal não tinha o botão para confirmar a visita, embora o lembrete o pedisse. Sem ele, toda visita marcada com antecedência viraria falta às 16h.
- Botão "Confirmar presença" no início do portal e em Agendar visita, da véspera até as 16h do dia. A lista mostra "Presença confirmada".

## Food Truck — novo aceite quando o regulamento muda
- Trocar o PDF passa a exigir novo aceite. Enquanto estiver pendente, o fornecedor não agenda, não entra na fila nem aceita vaga (validado no servidor). Visitas já marcadas continuam valendo.
- Pedido de aceite no início do portal, em Agendar visita e em Meu cadastro. Quem nunca teve aceite registrado também precisa aceitar. Sem migração.
- Auditoria guarda arquivo, versão e código de verificação (SHA-256) do PDF aceito. A ficha na Administração mostra quando falta o aceite.

## Food Truck — punição por falta (regra nova definida pela diretoria)
- A punição começa na 1ª falta e aumenta: 1 mês, 3 meses e 6 meses (3ª em diante). Antes era a cada 2 faltas.
- 1ª falta mantém as visitas já marcadas. Da 2ª em diante, as visitas dentro do período bloqueado são canceladas, saem da Agenda Oficial e a vaga vai para a fila.
- Durante o bloqueio não há novos agendamentos, nem para datas posteriores ao fim dele. Falta lançada com atraso não encurta bloqueio em vigor.
- Faltas antigas que ainda não tinham gerado bloqueio não são punidas retroativamente. A situação "Com falta pendente" deixou de existir.
- Punição registrada na auditoria (`food_truck.falta_punida`). O indicador "Faltas" do portal mostra o total de faltas.

## Food Truck — faltas automáticas e bloqueio
- Rotina de prazos ligada (`/api/cron/food-truck`), de hora em hora, das 10h às 18h: lembrete do dia, falta de quem não confirmou nem cancelou até as 16h (com retirada da Agenda Oficial) e prazo das vagas da fila. Vale só para visitas do dia; visitas anteriores não viram falta. No plano Hobby a execução ocorre em algum momento dentro de cada hora. Exige CRON_SECRET no Vercel.
- Visita marcada, ou vaga da fila aceita, no próprio dia já nasce confirmada.
- Fornecedor bloqueado não é chamado pela fila nem pode aceitar vaga.
- Falta registrada pela Administração avisa o fornecedor por e-mail; cancelamento pela Administração avisa o próximo da fila.

## Correção — telas com documento anexado não carregavam
- `ehPdf` saiu do visualizador (módulo do navegador) para `src/site/tipo_documento.ts`, que o servidor pode executar. Afetava Ficha do fornecedor, Ocorrências, Documentos da unidade (Administração), Minha unidade e Serviços (Portal).
- Teste novo impede que páginas do servidor importem funções comuns de módulos `use client`.

## Food Truck — alinhamento em Minha ficha
- Campos e botão "Trocar senha" na mesma margem esquerda do botão "Salvar ficha". O Meu perfil não muda.

## Administração — novo visual do painel
- Topo claro com a logomarca, menu lateral verde em bloco arredondado com busca no menu (Ctrl+K) e conteúdo em painel branco. Vale para todas as telas de /admin.
- Painel: saudação, seções "Precisa da sua atenção" e "Hoje no Golden Park" com contagens reais. Novas contagens (`src/painel/resumo_dia.ts`): reservas para aprovar, ocorrências abertas, reservas e food trucks do dia, cada uma conforme a permissão. Sem mudança no banco.

## Gestão de Food Trucks — indicadores compactos
- Número na mesma linha e com a mesma fonte do título, ícone e espaçamento menores. O Painel Administrativo não muda.

## Agenda Oficial — cores globais e correção retroativa
- Serviço único de cores (`publicacao_agenda/cores.ts`): Food Truck salgado Tangerina (6), doce Flamingo (4), livre Manjericão (10); Restaurante Banana (5); Associação Mirtilo (9). Food Truck pela categoria cadastrada, não pela vaga.
- Migração 0095: cores por organização. Tela "Identidade visual dos eventos" (Configurações › Agenda Oficial) com módulo, categoria, cor e pré-visualização; só o Gestor do Sistema (`sistema.configurar`) altera, com auditoria. Restaurante e Associação aparecem como "ainda não publica".
- Correção retroativa (`npm run corrigir-cores-agenda`): simulação por padrão; execução altera só o colorId (events.patch, sendUpdates=none) dos eventos vinculados no banco, em lotes, com novas tentativas e registro individual na auditoria; reversão por lote sem sobrescrever mudanças posteriores. Valida as cores em colors.get.

## Agenda Oficial — publicação padronizada do Food Truck (fase A)
- Serviço central `publicarEventoAgenda` (cria ou atualiza o mesmo evento, com local, cor e marcação `extendedProperties.private.origem = meunier`) e modelos de publicação separados das regras (`src/servicos/publicacao_agenda/`).
- Modelo do Food Truck: título "emoji Nome | Especialidade" (🚚 sem especialidade), descrição em seções (cardápio, pedidos, pagamento, facilidades, horário, portal), seções vazias omitidas, cor pela categoria real (salgado laranja, doce rosa), local institucional oficial. Mesmo modelo ao agendar e ao aceitar vaga da fila.
- Migração 0093: dados comerciais opcionais no cadastro (especialidade, Instagram, formas de pagamento, encomendas, entrega, observação, autorização para divulgar o WhatsApp). O WhatsApp só é publicado com autorização expressa.
- `processarPrazos` passa a devolver os eventos das visitas que viraram falta, para retirada da agenda.
## Food Truck — aprovação do cadastro pela Administração (regra nova autorizada pela diretoria)
- Migração 0094: situação do cadastro (em análise, aprovado, correção solicitada), quem analisou, quando e o motivo da correção. Fichas existentes ficam aprovadas; novas entram em análise.
- Só cadastro aprovado agenda, entra na fila ou aceita vaga (validado no servidor). Visitas já marcadas não são canceladas.
- Administração (food_truck.gerenciar): aprovar (exige cadastro completo) ou solicitar correções com motivo, na ficha do fornecedor; filtro "Análise" e aviso de cadastros aguardando. Decisões na auditoria e aviso por e-mail ao fornecedor.
- Portal: aviso em Meu cadastro e botão "Regularizar cadastro" no Agendar visita. Correção salva pelo fornecedor volta para análise.

## Food Truck (portal) — reformulação do Agendar visita
- Cabeçalho compacto verde com seta e título centralizado; "Categoria cadastrada" logo abaixo.
- Calendário: indicador dourado de "Minha visita", legenda completa (Disponível, Parcial, Lotado, Indisponível, Minha visita, Hoje), texto de capacidade e horário vindos dos parâmetros do sistema.
- Programação do dia: "Atendimento das 18h às 22h", vagas identificadas (Salgado 01, Salgado 02, Doce, Livre) com situação (Agendado, Confirmado, Minha visita) e "Vaga disponível" em verde.
- Ação única por data com confirmação compacta (Voltar / Confirmar) para agendar, entrar na fila e cancelar a própria visita; envio bloqueado durante o processamento; "Agendamento indisponível" quando não há ação possível.
- Botão permanente do regulamento sai da página inicial; o regulamento fica em "Meu cadastro", com visualização interna.
- Regras de negócio, fila e banco de dados inalterados.

## Food Truck (portal) — cartão "Próximos agendamentos"
- Cada agendamento em dois blocos: data (negrito), categoria e horário à esquerda; "Cancelar" à direita, centralizado, na mesma linha, no celular e no computador.
- A confirmação abre logo abaixo do agendamento, sem mover o botão, com "Voltar" e "Confirmar cancelamento". Regra de cancelamento e fila inalteradas.
- "Ver histórico de visitas" no rodapé do cartão, com linha divisória, ícone de histórico e seta.

## Food Truck — remarcar na mesma semana depois de cancelar (regra alterada a pedido da diretoria)
- Visita cancelada (pelo fornecedor ou pela Administração) deixa de contar nos limites de 1 visita por semana e 4 por mês; o fornecedor pode remarcar na mesma semana.
- Visita liberada por falta de confirmação até as 16h e visita com falta continuam contando.

## Central de Gestão de Food Trucks — fase 4 (comparecimento e histórico)
- Nova área Comparecimento (`/admin/food-truck/comparecimento`): grupos com contagem (aguardando tratamento, confirmada, agendada, falta registrada, realizada sem falta, cancelada) e lista do grupo selecionado; registrar falta com confirmação nas visitas aguardando tratamento. Substitui o antigo cartão "Confirmadas que não compareceram"; o indicador de faltas leva a essa área.
- Novo Histórico de visitas (`/admin/food-truck/historico`): filtros por período, fornecedor, categoria e situação. O histórico é preservado mesmo sem ficha ativa.
- Situações derivadas dos estados existentes; nenhuma visita vira falta automaticamente. Novo serviço somente leitura `src/servicos/food_truck_visitas.ts`; tabela compartilhada `TabelaVisitasFoodTruck`.
## Food Truck (portal) — confirmação de cancelamento visível
- A caixa "Confirmar cancelamento" dos próximos agendamentos abria flutuando abaixo do botão e era cortada pelo cartão no celular, impedindo a confirmação. Agora abre dentro do cartão, logo abaixo da visita. Somente CSS; regra de cancelamento inalterada.

## Central de Gestão de Food Trucks — fase 3 (fila de espera e parametrização)
- Fila de espera e parametrização separadas em subpáginas (`/admin/food-truck/fila` e `/admin/food-truck/parametrizacao`), no menu do módulo.
- Fila: tabelas do Design System com data pretendida, nome fantasia, posição, situação, prazo de confirmação, data e hora de ingresso, convocações realizadas e protocolo; resumo por data; histórico de movimentações; cancelamento com justificativa e encerramento com confirmação. Sem alteração manual da ordem.
- Parametrização: regras vigentes do sistema exibidas por assunto (somente leitura) e parâmetros da fila agrupados em fila, prazos e notificações; alterações continuam auditadas.
- `painelFilaAdmin` passa a trazer nome fantasia, ingresso e número de convocações. Nenhuma regra de negócio alterada.

## Central de Gestão de Food Trucks — fase 2 (fornecedores)
- Nova subpágina `/admin/food-truck/fornecedores`: busca por nome fantasia ou responsável e filtros por categoria, situação cadastral, documentação e situação operacional, em tabela responsiva (sem a linha única truncada).
- Ficha do fornecedor `/admin/food-truck/fornecedores/[id]`: cadastro, documentação no visualizador interno (download como opção, com `food_truck.documentos`), faltas e restrições, fila ativa e histórico de visitas. Endereço só com `food_truck.documentos`.
- Situações derivadas dos dados existentes, sem regra nova. Rota do documento passa a aceitar `?modo=visualizar`.
- Novo serviço somente leitura `src/servicos/food_truck_fornecedores.ts`.

## Central de Gestão de Food Trucks — fase 1 (visão geral e agenda)
- `/admin/food-truck` passa a ser a central "Gestão de Food Trucks": navegação do módulo, quatro indicadores com período de referência (fornecedores, visitas a partir de hoje, fila ativa, faltas pendentes dos últimos 14 dias) que abrem os registros filtrados.
- Calendário reaproveitado do portal do fornecedor e programação do dia com barra de vagas (componente compartilhado `BarraVagasFoodTruck`), fornecedores por vaga, reservas da fila, cancelamentos e faltas da data e fila de espera da data.
- Ficha do agendamento com dados, situação e as operações já existentes (documentação, cancelar, registrar falta), agora com confirmação.
- Novo serviço somente leitura `src/servicos/food_truck_central.ts` (exige `food_truck.gerenciar`). Nenhuma regra de negócio alterada.

## [Não publicado] — Fase 2 (em andamento)

### Food Truck · Agendar visita: correções
- Sobreposição: a regra antiga `.ft-barra { height: 12px }` prendia a barra em 12 px e fazia nomes e contagens vazarem sobre a lista. Nova barra (`.ft-barra-vagas`) em três linhas (categorias, segmentos, vagas livres), em fluxo natural, com quatro segmentos iguais.
- Cabeçalho da data: texto branco no verde (antes herdava o verde dos títulos), dia da semana com maiúscula, horário em dourado suave e em outra linha no celular, ícone de calendário dourado.
- Lista por categoria com "Vaga 01/02", nome do Food Truck ou "Disponível" (sem repetir "Livre"), ícones dourados (ocupada) e verdes (disponível) e "Minha visita".
- Botão contextual: Agendar minha visita · Consultar meu agendamento (com "Você já possui uma visita agendada nesta data.") · Entrar na fila de espera · Acompanhar fila de espera · Confirmar vaga liberada · Completar cadastro.
- Servidor: mensagem própria para visita na mesma data (a regra de 1 visita por semana continua e já impedia a duplicidade).
- Vagas reservadas para convocados da fila passam a contar como ocupadas no calendário e aparecem hachuradas na barra, como o servidor já fazia ao agendar.
- Calendário: dia com alguma vaga ocupada (e vagas restantes) fica dourado ("Parcial"), como a legenda indica.

### Visualizador interno de PDF (DocumentViewer)
- Componente global `src/site/document-viewer.tsx`, com PDF.js (`pdfjs-dist`, versão legacy, compatível com Safari antigo do iPhone). Abre por cima da página de origem: ao fechar, filtros, rolagem e estado ficam como estavam.
- Nome, categoria, versão, situação e aviso de versão não vigente; navegação entre páginas, página atual e total; ampliar, reduzir, ajustar à largura; tela cheia; busca no texto (quando o PDF tem texto); miniaturas no computador; teclado (setas, Home, End, +, -, Esc); download e impressão opcionais.
- Páginas desenhadas só perto da tela e liberadas ao se afastarem (documentos extensos). Estados de carregamento, erro, indisponível e acesso não autorizado.
- Rotas autenticadas existentes passam a aceitar `?modo=visualizar` (inline, sem download automático); sem ele, o arquivo é baixado. Resposta padrão em `src/site/resposta_arquivo.ts` (sem cache, `nosniff`).
- Auditoria separa visualização de download: Biblioteca (portal e administração), Contratos e Projetos de obras (estes dois não registravam o acesso antes).
- Aplicado na Biblioteca (portal e administração), Contratos e Projetos de obras. "Visualizar documento" é a ação principal (verde, ícone dourado); Baixar, Histórico de versões e Excluir são ações discretas; Excluir (que arquiva, sem apagar) pede confirmação.
- Worker do PDF.js copiado para `public/pdfjs/` na instalação (`postinstall`), sempre na versão do pacote.
- Etapa 2: visualizador também em regulamentos (áreas comuns e Food Truck), regras de uso das reservas, protocolo e decisão da autorização de mudança, documentos da ficha da unidade (administração e portal) e anexos de pedidos. Arquivos de imagem continuam pelo link.
- Rotas desses documentos usam a resposta padrão (`?modo=visualizar` ou download). Auditoria: documentos da unidade e documento do Food Truck diferenciam o modo; regulamentos, regras, anexos e decisão passam a registrar o acesso (`src/auditoria/acesso_documento.ts`).
- Documento do Food Truck: só a rota foi padronizada; a tela continua com o link, porque o arquivo pode ser imagem e a lista não informa o tipo.

### Site público: Localização e Fale conosco reformuladas
- Componentes públicos compartilhados (`src/site/publico.tsx`): título com linha dourada, cartão, título de cartão com ícone dourado, botão verde (48 px, cantos 8 px) e horário de atendimento. As duas páginas usam os mesmos componentes e tokens `--gp-*`; nenhuma cor nova.
- Endereço e horário continuam vindo do conteúdo do site (fonte única), divididos em linhas por `src/site/localizacao.ts`; se o texto mudar de formato, a página mostra o original.
- Localização: mapa (60%) e cartão (40%) lado a lado no computador e empilhados no celular; mapa, coordenada e Plus Code inalterados; "Como chegar" verde com ícone dourado.
- Fale conosco: três cartões alinhados, ícone do WhatsApp corrigido, botões "Iniciar conversa" (mesmo número de antes) e "Enviar e-mail" (novo, abre o aplicativo de e-mail) na mesma altura; sem formulário.
- Menu público marca a página atual em dourado (`aria-current`); itens do menu inalterados. Rodapé fica no fim da tela quando o conteúdo é curto.
- Validado em 320, 375, 390, 430, 768, 1024, 1280, 1440 e 1920 px, sem rolagem horizontal.

### Painel administrativo (etapa 11): encaminhamento entre setores
- Decisão do proprietário: registro sem bloqueio. Cada setor (Administradora externa → Administração do Golden Park → Setor de Obras) registra o parecer e encaminha ao próximo. A aprovação final continua com o Setor de Obras, com documentos e pré-requisitos (regra inalterada); a recusa continua possível.
- Migração `0092_encaminhamento_setores.sql`: setor atual do pedido e pareceres (somente inclusão, RLS `FORCE`).
- No detalhe do pedido, novo bloco Setores: situação de cada setor, histórico de pareceres, "Registrar parecer" (conferido ou pendência, com observação interna obrigatória na pendência) e "Encaminhar". Só encaminha com parecer "conferido" do setor atual.
- O acompanhamento (administração e morador) passa a refletir os pareceres nas etapas 3 e 4; uma pendência aparece como pendência.
- Nova notificação para quem aprova pelo Setor de Obras: "Processo encaminhado ao Setor de Obras".
- Auditoria e histórico registram cada parecer e cada encaminhamento.

### Correção: datas no fuso de São Paulo
- O banco roda em UTC: depois das 21h de Brasília, "hoje" já era o dia seguinte. Um vínculo criado à noite ficava com início no dia seguinte, e a validação de uma saída no mesmo dia era recusada.
- Migração `0091_data_sao_paulo.sql`: início padrão do vínculo pela data de Brasília.
- Também passam a usar a data de Brasília: encerramento de vínculo, a regra "a data de saída não pode ser no passado", a validação da data de nascimento de dependentes, os contratos vigentes (dias para o vencimento) e o início do acesso à ficha cadastral (meia-noite de Brasília).
- Fora desta correção: a vigência de licenças da plataforma (`plataforma.modulo_ativo`) continua em UTC.

### Painel administrativo (etapa 10): comunicado de saída
- Migração `0090_comunicado_saida_atendimento.sql`: responsável, origem (portal ou administração) e histórico de movimentações do comunicado de saída (somente inclusão, RLS `FORCE`).
- Nova tela `/admin/servicos/saida/[id]`: dados, origem, prazo, histórico, Assumir e Atribuir responsável, observação (interna ou para o morador) e decisão.
- A decisão usa a mesma regra de Serviços online: validar encerra o vínculo de morador ou inquilino na data de saída; o de proprietário é mantido.
- Nova solicitação ganha a opção Comunicado de saída: busca a unidade, lista as pessoas com vínculo ativo e registra em nome da escolhida. Não deixa duplicar um comunicado já aguardando validação.
- Comunicado assumido ou com observação conta como "Em análise". Fila, lista, busca e notificações abrem o detalhe; "Minhas" e "atribuída a você" valem também para a saída.

### Portal do Morador: mensagens da administração
- O acompanhamento do pedido (Minhas solicitações e /acompanhamento) mostra as mensagens da administração: complementações pedidas (pendente ou resolvida) e observações deixadas para o solicitante, com aviso quando há complementação pendente.
- A observação interna nunca é lida para o morador (só a coluna pública). Mesma fonte de dados da administração. Sem migração nova.

### Painel administrativo (etapa 9): busca com sugestões
- O campo do cabeçalho mostra sugestões enquanto você digita: espera 300 ms, agrupa por categoria (Unidades, Pessoas, Protocolos), tem indicador de carregamento, mensagem de "nenhum resultado" e navegação por teclado (setas, Enter, Esc).
- Nova categoria Pessoas: moradores, inquilinos e proprietários com vínculo ativo e o proprietário registrado na unidade. Só para quem tem `cadastro.gerenciar` ou `unidades.dados`.
- Protocolo de mudança abre direto o detalhe do pedido.
- Rota `/admin/busca/sugestoes` (JSON, sem cache), com sessão, organização e permissões conferidas no servidor. Sem JavaScript, o Enter continua levando à página de resultados. Sem migração nova.

### Painel administrativo (etapa 8): nova solicitação pela administração
- Migração `0089_origem_solicitacao.sql`: origem da autorização de mudança (`portal` ou `administracao`) e quem abriu.
- Botão "＋ Nova solicitação" no painel e na lista abre `/admin/solicitacoes/nova`, para registrar uma autorização de mudança em nome do solicitante (exige `servicos.decidir`).
- Usa a mesma função do pedido público, com as mesmas validações: o solicitante recebe o código no e-mail para confirmar e enviar os documentos. Se o e-mail não puder ser enviado, nada é registrado.
- O detalhe do pedido mostra a origem e quem abriu; o histórico e a auditoria registram a abertura pela administração.
- Ainda não implementado: comunicado de saída aberto pela administração (hoje depende da conta do morador).

### Painel administrativo (etapa 7): assumir e atribuir responsável
- Migração `0088_responsavel_solicitacao.sql`: responsável pelo atendimento da autorização de mudança (quem, desde quando e quem atribuiu).
- No detalhe do pedido, novo bloco Atendimento: "Assumir atendimento" (só se ninguém assumiu, para não tomar o atendimento de um colega sem querer) e "Atribuir a" (lista só pessoas com `servicos.decidir`). Pedido decidido não aceita troca.
- Registro no histórico do processo e na auditoria (responsável anterior e novo), com trava da linha.
- Lista de solicitações ganha o filtro "Minhas". Nova notificação: "Solicitação atribuída a você" (não avisa quem atribuiu a si mesmo).
- Ainda não implementado: responsável no comunicado de saída e encaminhamento ao próximo setor.

### Layout administrativo em todas as telas de /admin
- Novo `app/admin/layout.tsx`: todas as telas da administração usam o menu lateral, o cabeçalho, a busca e as notificações. As páginas não foram duplicadas nem tiveram regras alteradas; cada uma continua conferindo a permissão no servidor.
- Menu ampliado com as telas existentes, exibidas conforme a permissão: Perfis e acessos, Contratos, Biblioteca, Documentação de posse, Ocorrências, Controle de veículos, Estoque e Conteúdo do site.
- Ajuste compartilhado: no celular, títulos longos de página (`perfis-titulo`) quebram linha em vez de ultrapassar a tela. Afeta também o portal, só em telas estreitas.
- Validado em 18 telas de /admin, no computador (1440 px) e no celular (390 px), sem rolagem horizontal.

### Painel administrativo (etapa 6): agenda completa
- Migração `0087_agenda_completa.sql`: horário de início e término, local, responsável e registro de quem alterou ou cancelou (colunas opcionais; eventos antigos seguem como "dia todo").
- Nova página `/admin/agenda` com modos dia (grade de horários), semana, mês e lista; controles Hoje, anterior, próximo, seleção de data e filtro por agenda (Associação, Restaurante, Food Truck).
- Criar, editar, reagendar e cancelar compromissos, com auditoria e trava da linha durante a alteração. Cancelar só oculta (registro preservado).
- Eventos do Restaurante e visitas de food truck aparecem só para consulta: continuam geridos nos seus módulos.
- Notificações novas: compromisso alterado e cancelado. Quem fez a ação não é avisado da própria ação.
- O painel mostra o horário e o local na agenda do dia; "＋" e "Abrir agenda completa" levam à nova página, e o item Agenda do menu também.
- Ainda não implementado: filtro por departamento e por colaborador, e eventos privados (dependem de dados que ainda não existem).

### Painel administrativo (etapa 5): central de notificações
- Sino no cabeçalho com contador de não lidas, as 6 mais recentes, "Marcar todas como lidas" e histórico em `/admin/notificacoes` (últimos 30 dias).
- Notificações calculadas a partir dos fatos, como no portal (sem cópia, chave estável, sem duplicidade): nova solicitação, documento recebido, prazo vence hoje ou amanhã, prazo vencido e novo compromisso na agenda.
- Leitura por pessoa em `comunicacao.notificacoes_lidas` (chaves `adm:`). Abrir uma notificação marca como lida e leva ao registro; o destino vem do servidor.
- Cada tipo respeita a permissão correspondente (`servicos.decidir`, `agenda.ver`). Sem migração nova.
- Ainda não implementado: atribuição ao colaborador, encaminhamento ao departamento e alteração ou cancelamento de compromisso (dependem de dados que ainda não existem).

### Painel administrativo (etapa 4): lista de solicitações
- Nova página `/admin/solicitacoes`: filtros por situação (em aberto, novas, em análise, prazo vencido, concluídas hoje, decididas), tipo e protocolo ou unidade, com paginação no banco (20 por página).
- Os quatro cartões e o "Ver todas" do painel abrem a lista com o filtro aplicado. O item "Solicitações" do menu passa a abrir esta página.
- Sem migração nova.

### Painel administrativo (etapa 3): detalhe do processo
- Nova tela `/admin/servicos/mudanca/[id]` (botão "Analisar" da fila e link "Ver detalhe e histórico" em Serviços online): dados do pedido (CPF mascarado), prazo, etapa atual, documentos, histórico de movimentações, etapas e decisão.
- Novas ações: registrar observação (interna ou para o solicitante), solicitar complementação ao morador e marcar complementação como resolvida. Usam as tabelas da migração 0085; sem migração nova. Auditoria na mesma transação.
- A complementação aberta aparece para o morador como "Pendência" em Minhas solicitações (mesma fonte de dados).
- Aprovar e recusar continuam com as mesmas regras de Serviços online.
- Ainda não implementado: assumir atendimento, atribuir responsável, encaminhar ao próximo setor e detalhe do comunicado de saída.

### Painel administrativo (etapa 2): prazos
- Migração `0086_prazos_solicitacoes.sql`: prazo em dias corridos por tipo de solicitação (mudança e saída), com RLS `FORCE`.
- Tela `/admin/prazos` (link em Configurações). Só o Gestor do Sistema (`sistema.configurar`) altera; quem decide serviços apenas consulta. Toda alteração vai para a auditoria.
- O painel passa a mostrar Vencido, Hoje, Amanhã ou a data, e o cartão Prazo vencido conta as solicitações atrasadas. Sem prazo cadastrado, continua "Sem prazo" e "—".

### Painel administrativo (etapa 1)
- Layout administrativo compartilhado (`src/site/admin/`): menu lateral recolhível com preferência salva no navegador, gaveta no celular, cabeçalho verde com busca e menu da conta.
- Configuração central dos departamentos (`src/painel/departamentos.ts`); o menu só mostra telas existentes e permitidas.
- Nova página `/admin/painel`: indicadores reais (novas, em análise, concluídas hoje), fila de atendimento com as 5 prioritárias e agenda do dia com navegação por semana.
- "Prazo vencido" aparece como "—" porque ainda não há prazos cadastrados pelo gestor; a fila mostra "Sem prazo".
- Busca `/admin/busca` por unidade e protocolo, respeitando permissões.
- Sem migração nova. Testes em `tests/painel_administrativo.test.ts`.

### Autorização de mudança: fase 2
- Acompanhamento do pedido usa as 6 etapas do processo (regra de `processo_mudanca.ts`).

### Portal do Morador: Minhas solicitações
- Nova página `/portal/solicitacoes` com banner, navegação, nova solicitação, histórico com filtro e paginação, tabela (desktop) e cards (mobile).
- Acompanhamento em modal a partir do botão "Acompanhar". Só o serviço de autorização de mudança aparece, pois os demais ainda não existem.
- Situação "Cancelada" aparece no filtro, mas o banco ainda não tem esse estado.
### Adicionado
- Food Truck · Fila de espera, fase 4 (administração): painel com filas por data e categoria, inscrições ativas em ordem, histórico de movimentações, encerramento de fila e cancelamento de inscrição com justificativa (ambos na trilha de auditoria), e parametrização (ativa, máximo por fila, prazo, antecedência, horário limite, e-mail). Parâmetros são provisórios até aprovação administrativa. Migração 0084 (aguarda autorização para produção).
- Food Truck · Liberação de vagas (fase 3): vaga reservada para convocado conta como ocupada; confirmar a vaga cria a visita com agenda; recusar passa a vaga ao próximo da fila; avisos por e-mail ao convocado (antes, o cancelamento não enviava avisos).
- Food Truck · Fila de espera (fase 2): na agenda, com categoria lotada, faixa com a quantidade aguardando e botão "Entrar na fila de espera"; com inscrição ativa, faixa com a posição e "Sair da fila de espera". Indicador "Em espera" no início do Food Truck.
- Food Truck · Agendar visita: layout em uma única tela (cabeçalho compacto, calendário compacto com vagas x/4, cartão único da data com barra segmentada e lista de 4 vagas, botão de ação fixo acima da barra inferior). Em telas largas, duas colunas.
- Food Truck (fila de espera, fase 1 — backend): protocolo individual por ingresso, ordem por ingresso com desempate por id, uma inscrição ativa por data, bloqueio para cadastro não enviado, Food Truck bloqueado ou visita já agendada na data, ingresso só com a categoria lotada. Estados completos da fila (migração 0083, aguardando aprovação para produção).
- Documentação: arquitetura do módulo Gestor do Sistema (Dashboard do Gestor do Sistema) e hierarquia recomendada, em CLAUDE.md, ARQUITETURA.md e ROADMAP.md. Funcionalidades ainda não implementadas.
- Food Truck (ficha): botão "Excluir arquivo escolhido" para desfazer a escolha antes de salvar, e "Excluir documento anexado" para remover o documento já salvo (com auditoria).
- Portal · Biblioteca: grade de pastas (duas colunas, com a contagem de arquivos por categoria), nas cores da marca.
- Biblioteca (administração): lista de documentos publicados no topo, janela "Inserir documento (PDF)" recolhida por padrão e campo "Nome do documento" para documentos novos. Documentos aguardando publicação ficam em lista separada.
- Segurança (MFA) saiu da página inicial e do menu da administração e passou para o painel do gestor (Configurações, seção Sistema).
- Design System Golden Park, fase 1: tokens `--gp-*` e lista compacta (`gp-rotulo-secao`, `gp-lista`, `gp-item`) aplicada à navegação de Minha unidade, agrupada em Gestão residencial e Gestão administrativa.
- Design System Golden Park, fase 3 (telas logadas): campo universal de envio de arquivo (`CampoDocumento`) na Biblioteca e nos documentos da unidade (administração). A linha do tempo e as telas públicas ficam para as próximas etapas.
- Design System Golden Park, fase 2: Meu perfil com linhas editáveis (lápis abre o formulário, fechado por padrão) e grupos Dados da conta, Preferências e Segurança.
- Aviso de aniversário: o e-mail vai para o responsável marcado no cadastro da unidade (antes, para o primeiro vínculo ativo).
- Reservas: foto de cada área comum (miniatura quadrada à esquerda do cartão, como na referência). A administração anexa a foto no painel de controle. Migração 0078 (não aplicada em produção).
- Notificações: marcar todas como lidas. Migração 0077 (não aplicada em produção).
- Biblioteca: sem aprovação em dupla. Quem anexa um documento também pode publicá-lo. A administração (papel administradora) ganha permissão de publicar. Migração 0076 (não aplicada em produção).
- Minha unidade: Notificações (comunicados, respostas às suas solicitações e avisos de cadastro da unidade para o responsável) e Histórico da unidade (entradas e saídas, cadastro, documentos, pedidos e alterações; só o responsável).
- Serviços online: só o responsável da unidade abre reclamações, sugestões, elogios e pedidos de serviço. Dependentes e demais moradores não abrem esses pedidos (reservas continuam liberadas).
- Responsável pela unidade marcado pela administração ao vincular a pessoa (caixa "Responsável pela unidade"). Só o responsável vê os documentos do setor de obras. Migração 0075 (não aplicada em produção).
- Minha unidade: atalhos para dependentes, veículos, pets, documentos de obras e ocorrências.
- Biblioteca: leitura por perfil. O gestor escolhe, em "Leitura da biblioteca por perfil", quais perfis leem cada tipo de documento. Novos tipos: notas fiscais e contratos. Só administração (anexar e excluir) e gestor (configurar leitura) alteram documentos; diretoria só consulta. Migração 0073 (não aplicada em produção).
- O card "Documentos" do portal passa a se chamar "Biblioteca". Migração 0072 (não aplicada em produção).
- Biblioteca: a administração (papel administradora) anexa e exclui documentos. Excluir arquiva as versões (somem da área do morador; arquivo e histórico ficam guardados). Migração 0071 (não aplicada em produção).
- Documentos no portal do morador: card "Documentos" com atas, estatuto e regulamentos, regulamento interno, decretos e leis (biblioteca publicada, só leitura) e regulamento das áreas comuns. Novas categorias na biblioteca. Migração 0070 (não aplicada em produção).
- Reservas: cada espaço tem descrição, aprovação (automática ou com aprovação), capacidade, duração por reserva, mobiliado e horário de funcionamento, mostrados na tela de detalhes. Migração 0069 (não aplicada em produção).
- Reservas de áreas comuns: a administração cadastra espaços e aprova ou recusa pedidos; o morador pede horário (8h às 21h), vê o calendário por cor e cancela. Uma reserva por morador por dia. Migração 0069 (não aplicada em produção).
- E-mail opcional do dependente, para receber os comunicados da associação. Guardado na tabela protegida. Migração 0068 (não aplicada em produção).
- Card "Pedido de saída" renomeado para "Aviso de saída" (ordem no fim da tela inicial). Migração 0067 (não aplicada em produção).
- Aviso de aniversário: todo dia às 8h (horário de Brasília), e-mail ao responsável da unidade no dia do aniversário do próprio responsável (dependentes não entram). Cada aniversário é avisado uma vez por ano. A pessoa desliga o aviso em "Meu perfil". Migração 0066 (não aplicada em produção). Exige RESEND_API_KEY, MEUNIER_EMAIL_REMETENTE e CRON_SECRET no Vercel.
- Tela para informar data de nascimento e sexo dos dependentes já cadastrados (link na tela de Unidades). Só cadastro.gerenciar.
- Dependente com data de nascimento e sexo (opção "prefiro não opinar"), guardados em tabela própria; dependentes validados entram nas estatísticas de Informações. Migração 0064 (não aplicada em produção).
- Como deseja ser chamado: apelido no "Meu perfil", usado na saudação de boas-vindas (portal e Food Truck). Sem apelido, usa primeiro e último nome. Migração 0065 (não aplicada em produção).
- Estoque: item "Estoque" no menu da administração, com abas Almoxarifado e DML (Depósito de Material de Limpeza) (casca, ainda sem itens). Permissão `estoque.ver`. Migração 0063 (não aplicada em produção).
- Controle de veículos dos moradores, por unidade (placa, modelo, cor). Administração cadastra e corrige; diretoria consulta; gestor tem tudo. Permissões `veiculos.ver` e `veiculos.gerenciar`. Migração 0062 (não aplicada em produção).
- Food Truck: administração (visitas, cadastros, cancelamento e marcação de falta) e regra de faltas (cancelamento até 16h; falta automática para quem não cancela; falta manual para confirmada sem comparecimento; bloqueio de 1, 3 e 6 meses a cada 2 faltas). Migrações 0052 e 0054 (aplicadas em produção).
- Troca de senha pela própria conta, na tela "Meu perfil", para todos os perfis. Mínimo de 8 caracteres. Encerra as sessões. Sem aviso por e-mail, por decisão do proprietário.
- Regulamentos em PDF, enviados por administração e gestor (Food Truck; áreas comuns depois). Migração 0058 (aplicada em produção).
- Food Truck: aceite obrigatório do regulamento no cadastro da ficha (antes de salvar). Migração 0060 (aplicada em produção).
- Food Truck: limite por pessoa de 1 visita por semana (domingo a sábado) e 4 por mês (mês do calendário). Todas as visitas marcadas contam, inclusive canceladas e faltas.
- Logomarca do sistema, trocada só pelo gestor, com cores extraídas da imagem (principal e destaque) aplicadas ao site. Migração 0059 (aplicada em produção).

### Alterado
- Diretoria só consulta. Quem edita e configura tudo é o Gestor do sistema, uma conta externa do proprietário (não é conta da administração). Migração 0055 (aplicada em produção).
- Agenda única com três calendários (Associação, Restaurante e Food Truck, este composto pelas visitas). Quem cadastra grava no calendário do próprio perfil; só o gestor escolhe. Migração 0056 (aplicada em produção).
- Configurações: seção "Sistema (gestor)", visível só para quem tem `sistema.configurar`.
- Produção: a conta do proprietário (`claudevmeunier@gmail.com`) ficou com os perfis gestor do sistema e diretoria, sem o perfil administrador.

### Decidido
- Food trucks: a agenda oficial fica no Google Agenda (fonte de verdade, usada nas agendas dos moradores). Agenda própria no portal fica para o futuro.
- Eventos e cadastros de food truck e restaurante não levam logomarca. Cardápio e demais links externos são campos de link.
- Cadastro de food truck e restaurante: número de registro, CPF do responsável, CNPJ (opcional no food truck, obrigatório no restaurante). Sem bloqueio de agendamento por data (a regra de abril de 2027 foi cancelada pelo proprietário); limite de 90 dias fica para planejamento.
- Detalhes em PROMPT_MESTRE.md, item 15.

### Adicionado
- Contratos (Fase 5, primeira entrega): cadastro com PDF digitalizado (cifrado), lista de vigentes por vencimento e alertas de 60 e 30 dias. Permissões `contratos.ver` e `contratos.gerenciar`. Migração 0044 (pendente de aplicação em produção). Testes em tests/contratos.test.ts.
- Diretoria com quase todas as permissões: exceto `financeiro.lancar` (segregação de funções) e `mudancas.obras` (aprovação de obras é só do Setor de Obras).
- Perfis "Setor jurídico" (documentos jurídicos das unidades, consulta às unidades e ao financeiro para cobrança) e "Restaurante" (criar eventos na agenda). Migração 0043 (pendente de aplicação em produção). Testes em tests/perfis_juridico_restaurante.test.ts. O painel de processos ainda não existe.
- Script de dados de demonstração (scripts/demo_sintetico.ts, comando `npm run demo`): cria organização, unidade, administradora, Setor de Obras, candidato e pedido de mudança, todos sintéticos. Exige MEUNIER_DEMO=1 e não roda em produção.
- Design System, fase 4 (formulários): campos, mensagens de erro e de sucesso, ações e responsividade para celular nas telas do candidato e da administradora. Conferido em celular e computador com dados sintéticos.
- Tela da administradora em /admin/posse: verificação do documento de posse ou de aluguel, com aceite ou reprovação (motivo obrigatório e e-mail ao solicitante). Não aprova a mudança. Migração 0035 (pendente de aplicação em produção). Testes em tests/posse_verificacao.test.ts.
- Design System (fases 1 a 3 em andamento): DESIGN_SYSTEM.md na raiz, regra no CLAUDE.md, tokens e componentes em globals.css, cabeçalho padrão da página (CabecalhoPagina) e linha do tempo do processo (LinhaDoTempo).
- Cadastro e vínculo da unidade: matrícula e CPF do proprietário na unidade, com índice único da matrícula. Migração 0031 (aplicada em produção).
- Candidato a morador: perfil com a permissão de acompanhar o próprio pedido. Migração 0033 (aplicada em produção).
- Cadastro do candidato por código no e-mail e senha. Migração 0034 (tabela de cadastros pendentes com RLS forçado; aplicada em produção).
- Acompanhamento do pedido de mudança em /acompanhamento, com login do candidato (sem MFA, prazo de 30 dias) e criação de conta em /acompanhamento/cadastro.
- Conta de candidato vira conta de morador quando a mudança é aprovada.
- Tela de criação de conta do candidato em /acompanhamento/cadastro: código enviado por e-mail e criação da conta com senha. A lógica já tem testes em tests/cadastro_candidato.test.ts.
- Conta de candidato vira conta de morador quando a autorização de mudança é aprovada: o perfil de candidato é trocado pelo de morador na mesma organização. Registrado na auditoria. Testes em tests/morador_mudanca.test.ts.
- Tela de acompanhamento do pedido de mudança em /acompanhamento: o candidato entra com e-mail e senha e vê as etapas do próprio pedido (linha do tempo padrão). Testes em tests/acompanhamento_pedido.test.ts.
- Login do candidato a morador com e-mail e senha, sem MFA. A conta vale por 30 dias a partir do cadastro; sessão de outro perfil é recusada e revogada. Testes em tests/login_candidato.test.ts.
- Morador na autorização de mudança: documento de identificação e comprovante de endereço (sem contrato). Migração 0032 (aplicada em produção). Textos explicativos de proprietário, inquilino e morador na tela do pedido. Limite de 10 MB e documentos só em PDF digitalizado. Testes em tests/morador_mudanca.test.ts.
- Campo proprietário na ficha da unidade (migração 0029, aplicada em produção).
- Perfil da administradora, com a única permissão de verificar a posse e informar o proprietário da unidade. Migração 0030 (pendente de aplicação em produção). Testes em tests/perfil_administradora.test.ts.
- Pré-requisitos da mudança por unidade (documento de posse, interfone, limpeza do lote e da rua, jardinagem, Sentinel). Cada item é registrado com a data de realização, e a aprovação exige os seis. Migração 0028 (pendente de aplicação em produção). Testes em tests/pre_requisitos.test.ts.
- Autorização de mudança: o pedido informa se a pessoa é proprietária ou inquilina. A aprovação exige o contrato correspondente (inquilino: contrato de aluguel; proprietário: contrato de compra e venda). Migração 0027 (coluna condição e novos tipos de documento). Testes em tests/mudanca_documentos.test.ts.

### Alterado
- Responsável da unidade é quem mora nela agora: responsável morador, depois inquilino, depois dependente sozinho; sem moradores, o proprietário da matrícula. Dependente pode abrir a ocupação quando fica sozinho. Pet e veículo não mudam o responsável. Testes em tests/ficha_morador.test.ts e tests/proprietario.test.ts.
- Inquilino que passa a morar vira o responsável (o proprietário deixa a função). Na saída do inquilino, a responsabilidade volta ao proprietário, se houver. Teste em tests/proprietario.test.ts.
- Regras do proprietário: quem mora e é proprietário é responsável (não pode ser dependente nem inquilino); o proprietário só assume a responsabilidade quando não há inquilino no imóvel. Testes em tests/ficha_morador.test.ts e tests/proprietario.test.ts.
- Proprietário é uma condição separada do papel de moradia (qualquer morador pode ser proprietário; quem não mora tem papel "não mora"): não abre ciclo, assume a responsabilidade automaticamente quando não há morador responsável, e a troca é registrada no histórico. O ciclo fecha só quando não resta morador aberto. Testes em tests/proprietario.test.ts.
- Unidade sempre com responsável: a saída do responsável só é aceita depois que outro responsável foi aceito. A saída não fecha mais o ciclo de ocupação nem encerra os demais itens. Testes em tests/ficha_morador.test.ts.

### Adicionado
- Regra da ficha: o primeiro morador de uma unidade (sem cadastro ativo ou pendente) deve ser o responsável. Aplicada no servidor; testes atualizados em tests/ficha_morador.test.ts.
- Parentesco na ficha (dependente e contato de emergência) em lista fixa (dropdown), com validação no servidor. Testes em tests/parentesco.test.ts.
- Cliente somente leitura do serviço de boletos (Ahreas/Ciscar), em `src/boletos/ahreas.ts`. Ainda não ligado a nenhuma tela; sem credenciais no repositório. Testes com servidor simulado em tests/boletos_ahreas.test.ts.
- Avisos por e-mail para a administração (novo pedido) e para o Setor de Obras (contato confirmado). Sem dados pessoais no aviso.
- Autorização de mudança em etapas: pedido com CPF, código de confirmação no e-mail, confirmação de contato pela administração antes de liberar documentos. Migração 0025.
- Dados do morador: CPF (cifrado, mostrado mascarado), data de nascimento e sexo. Estatísticas de moradores em /admin/unidades (idade média, sexo, crianças). Migração 0024.
- Endereço da unidade simplificado: rua, número e CEP (migração 0023). Campos quadra e complemento saíram do cadastro; a unidade já é quadra e lote.
- Ciclo de ocupação da unidade: abre com o responsável ou inquilino aceito, dependentes entram nele, e fecha com o comunicado de saída aceito. Histórico de ciclos na ficha. Migração 0022.
- Cadastro de morador na ficha da unidade (papel: responsável, inquilino ou dependente). Ao ser aceito pela administração, preenche a ficha da unidade. Sem acesso ao sistema. Migração 0021 (categoria inquilino). Testes em tests/ficha_morador.test.ts.
- Seletor de unidade (quadra e lote) em /admin/unidades para abrir a ficha. Campo Tipo removido das telas (unidades são casas); quadra e lote são fixos na ficha.
- Tela única da unidade (/admin/unidades/[id]): dados editáveis (identificador fixo), histórico de alterações com valor anterior e novo, vínculos atuais e encerrados, ficha e documentos. Migração 0020 (histórico somente de inclusão). Testes em tests/historico_unidade.test.ts.
- Next.js com páginas públicas do Golden Park (conteúdo provisório).
- Logomarca Golden Park e árvore da Olívia.
- Testes do menu público e das exclusões da spec.
- Logomarca oficial (arquivo original) aplicada no site, e ícones do app regenerados a partir dela.
- Decisão da autorização de mudança em PDF (migração 0014): emitida na aprovação ou recusa, cópia imutável, com motivo e requisitos. Baixa só pela administração.
- Ficha cadastral da unidade (migração 0013): categorias com campos mínimos, inclusão validada por outra pessoa, pedido de saída pelo morador, morador só vê itens desde o início do próprio vínculo.
- Autorização de mudança com documentos (PDF, JPEG, PNG, WebP; até 5 MB; até 5 por pedido), checklist e protocolo em PDF. Aprovação exige documento de identidade e saída anterior validada. Migração 0012.
- Correção: datas dos serviços online quebravam a tela (valor Date); agora chegam como texto AAAA-MM-DD.
- Fotos no CMS: envio (JPEG, PNG, WebP; até 3 MB, conferido pelo conteúdo do arquivo), publicação por outra pessoa, galeria em Nossa estrutura. Migração 0011. Fotos ficam no banco por enquanto (armazenamento em R2 fica para depois).
- Importação de unidades por CSV com prévia e confirmação (/admin/unidades/importar). Apenas linhas válidas e novas são gravadas, em uma transação.
- Serviços online: comunicado de saída (/portal/saida, com validação e encerramento só de ocupação) e autorização de mudança pública (/servicos-online), com fila em /admin/servicos. Migração 0010; permissão servicos.decidir.
- PWA instalável: manifesto, ícones 192/512, service worker (áreas autenticadas nunca em cache) e página sem conexão.
- Cadastro básico de unidades (identificador permanente) e vínculos temporais de moradores (/admin/unidades). Minha unidade no portal. Migração 0009; permissão cadastro.gerenciar (módulo cadastro_basico).
- Portal do morador básico (/portal): login de morador, comunicados publicados. Tela de comunicados em /admin/comunicados, com publicação por outra pessoa. Migração 0008; papel 'morador'.
- MFA obrigatório para a administração do site (/admin/mfa) e botão Sair.
- Tela de edição do CMS (/entrar e /admin/conteudo) e leitura do conteúdo publicado pelo site (MEUNIER_ORG_ID).
- CMS (backend): versões de conteúdo com estados rascunho, em revisão, publicada e arquivada; quem escreve não publica; histórico preservado; permissões conteudo.ver/editar/publicar (migração 0007).

## [Não publicado] — Fase 1 (fundação, backend) — aceita em 10/12/2026
### Adicionado
- Migrações 0001 a 0005: plataforma, identidade, auditoria, RLS e catálogo inicial.
- Autenticação com scrypt, sessões opacas, bloqueio por falhas e TOTP (MFA).
- Organizações com papéis padrão, participações, permissões e segregação de funções.
- Licenças, habilitação de módulos e regra de dependências no banco.
- Auditoria somente de inclusão.
- Scripts de migração, backup cifrado, rotina com retenção e restauração com verificação de integridade.
- 58 testes automatizados (isolamento, autorização, módulos, autenticação, criptografia, auditoria, backup e pendências).
- Migração 0006: reuso de TOTP, limite por IP, conflitos ao alterar papel.
- Troca de senha com encerramento de sessões e limite de 5 sessões ativas.
- Papéis customizados com verificação de conflito.
- Exportação completa dos dados da organização, com auditoria.
- Workflow de CI (GitHub Actions) com PostgreSQL 16.
- Documentação obrigatória.

### Observações
- A migração 0004 foi ajustada durante a Fase 1, antes de qualquer implantação, para restringir o acesso do papel de plataforma à coluna `id` de participações. A partir da primeira implantação, mudanças em migrações aplicadas exigirão nova migração.

## Biblioteca de documentos (em andamento)
- Migração 0018: documentos com versões, aprovação em dupla e arquivos cifrados.
- Serviço `src/biblioteca/servico.ts` com testes em `tests/biblioteca.test.ts`.
- Pendente: telas administrativas e aplicação da migração 0018 em produção.
- Migração 0019: empreendimento e situação nas unidades; documentos por unidade separados por setor (administrativo, obras, jurídico).
- Gestão de pessoas e permissões na administração (`/admin/usuarios`): cadastro com senha temporária e alteração de papéis.
- Políticas temporárias: MFA e aprovação em dupla desligados por decisão da administração (`src/seguranca/politica.ts`), para ganhar tempo. Reavaliar antes de dados reais.

## Agenda: falha de leitura do Google deixa de ser silenciosa
- Quando a leitura do Google Agenda falha, a tela inicial e a agenda completa passam a
  avisar que estão mostrando só o que foi criado no sistema. Antes o erro ia para o log
  do servidor e a lista incompleta aparecia como se estivesse completa.
- `listarAgenda` devolve `googleIndisponivel`.

## Documentos fiscais (primeira fase)
- Nova tabela `servicos.documentos_fiscais`, com isolamento por organização, RLS com FORCE
  e chave de deduplicação pelo hash do anexo.
- Leitura automática de nota, fatura e boleto: XML da NF-e quando existe, linha digitável
  do boleto para valor e vencimento, e leitura do texto do PDF por alinhamento de coluna.
  O que não for entendido fica marcado como pendente, em vez de ser preenchido no chute.
- Permissões `fiscal.ver` e `fiscal.registrar`; tela em /admin/notas-fiscais.
- Os papéis `tesouraria` e `tesouraria_fechamento` entraram no catálogo de modelos: a
  migração 0125 só os havia criado nas organizações que já existiam.

## Nomes no menu da administração
- "Contabilidade" passou a se chamar "Tesouraria" (a escrituração e os demonstrativos).
- O painel que se chamava "Tesouraria" passou a se chamar "Radar financeiro".
- Os títulos das telas acompanham os botões, como manda a regra 20.

## Leitura de caixa no Radar financeiro
- Novas tabelas `servicos.caixa_lancamentos` e `servicos.caixa_aberturas`, com isolamento
  por organização e RLS com FORCE. Um lançamento é entrada ou saída, nunca os dois, e a
  reimportação do mesmo movimento não duplica.
- Três situações: movimento (saiu de fato), cheque (emitido, não compensado) e compromisso
  (previsto, não pago). Só o movimento mexe no saldo; os outros dois entram como
  comprometido e reduzem a sobra livre.
- Indicadores: resultado e saldo mês a mês, saldo livre, saída média, meses de folga no
  ritmo atual e o pior trimestre do exercício.
- O Radar passa a mostrar as duas leituras lado a lado, dizendo na tela o que cada uma
  responde: competência é se a taxa cobre o custeio; caixa é se o dinheiro está na conta
  quando a despesa vence.
- Permissões `caixa.ver` e `caixa.importar`.
- Valores em tabela deixam de quebrar em tela estreita: a tabela rola.

## Cores do resultado e nomes das receitas
- Na coluna Resultado, valor negativo em vermelho e positivo em azul, nas duas tabelas do
  Radar. O sinal continua no número, para quem não distingue as duas cores.
- "Receitas acessórias" passou a se chamar **receitas extraordinárias**: o que entra sem
  estar previsto, como juros, taxa de uso do Golden Gourmet, rendimento e ressarcimento.
- O que se chamava "taxa extraordinária" passou a se chamar **aporte**: a contribuição
  aprovada em assembleia para uma obra, como a das quadras. Os nomes das contas foram
  atualizados no plano financeiro e no plano contábil, inclusive em produção.
- A leitura aceita os dois nomes: os nove demonstrativos gravados antes da troca continuam
  somando certo, e os novos passam a usar "Aporte".

## Captura das notas fiscais por e-mail
- Cliente do Zoho Mail com autenticação de Self Client: um refresh token guardado no
  ambiente é trocado por um token de acesso de uma hora a cada uso. Acesso só de leitura:
  o sistema lê mensagens e baixa anexos, e nunca move, marca ou apaga nada na caixa.
- Leitura de PDF no servidor com o pdfjs que o projeto já usava, remontando o layout por
  coordenada — sem isso, o alinhamento que diz qual valor pertence a qual rótulo se perde.
  Conferido contra os cinco PDFs da amostra: leitura idêntica à da ferramenta de
  referência usada na validação contra o papel.
- Captura varre as pastas de notas e boletos, lê cada anexo e grava sem duplicar. Um
  anexo ilegível fica registrado como falha e a varredura segue.
- Botão "Buscar notas no e-mail" na tela, para quem tem fiscal.registrar.
- Variáveis de ambiente: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET e ZOHO_REFRESH_TOKEN; os
  domínios (ZOHO_DOMINIO_CONTAS e ZOHO_DOMINIO_API) só mudam fora do Brasil.

## Radar financeiro: a barra, o cartão de reajuste e a composição
- A barra do primeiro cartão media a cobertura, que cresce quando está bom: enchia
  justamente quando não havia problema, e transbordava quando ia bem. Agora mede quanto
  da arrecadação a operação consome — 100% é toda a receita do mês, e passar disso é
  gastar mais do que entra. É o espelho da cobertura, e o que cabe numa barra.
- O cartão de reajuste mostrava um traço quando não havia reajuste a fazer. Agora diz,
  em reais por unidade, o que falta ou o que sobra em relação ao que a unidade custa —
  a mesma conta que o leitor faz com os dois cartões de valor ao lado, com o percentual
  no rodapé. Há teste travando essa coerência.
- A composição do custeio virou barras com o rótulo dentro: nome e percentual à esquerda,
  valor à direita. Mostra todos os grupos, não só os oito maiores, e o rodapé diz que os
  valores são a soma do período — antes o centro da rosca trazia a média mensal ao lado
  de valores acumulados.

## Radar financeiro: gráficos e alinhamento
- A linha de tendência era desenhada com stroke-dasharray sobre pathLength. No Safari,
  com o SVG esticado na horizontal e traço de espessura fixa, trechos da linha sumiam.
  A linha agora entra inteira, com um fade; o movimento fica no ponto do fim.
- "De onde vem o dinheiro" virou barras, como "Em que o dinheiro é gasto". As duas
  roscas traziam a média mensal no centro ao lado de valores acumulados nas linhas.
- Os cartões "Custo de cada unidade", "O que cada unidade paga" e a diferença entre eles
  eram a mesma conta repartida em três. Viraram um gráfico de duas colunas com a
  diferença embaixo. As colunas saem do zero: quando os valores são próximos elas ficam
  parecidas mesmo, e um eixo truncado faria 2,8% parecer um abismo.
- Nas linhas de destaque, rótulo e valor voltam a ficar lado a lado sempre que cabem; só
  o que não couber quebra.
- O medidor de consumo virou vertical: o trilho inteiro é a receita, o topo é 100% e a
  barra sobe até onde o gasto alcançou. Gastar mais do que entrou enche o trilho e fica
  dito em palavras, porque não há para onde a barra subir.
- Nas colunas por unidade, a diferença saiu do rodapé e ficou entre as duas barras, que
  é o vão que ela mede; as colunas se aproximaram.
- Percentuais com vírgula decimal. toFixed sempre escreve ponto, e "102.8%" em
  português se lê como separador de milhar: pareciam cento e dois mil por cento.

## Radar financeiro no layout de painel
- A tela da tesouraria passou ao layout de painel aprovado, com a superfície escura
  registrada no DESIGN_SYSTEM (seção 17) como variante desta tela só. Estilos em
  `src/site/radar.css`, atrás de tokens; peças próprias em `src/site/radar.tsx`.
- A coluna "Resultado" do mês mostrava dez meses negativos sob um total positivo: o mês
  comparava só a taxa com o custeio e o período comparava taxa mais investimento. O painel
  passou a expor `sobraUnificada`, na mesma base da cobertura que está ao lado.
- As colunas por unidade trocaram de ordem: o que entra primeiro, o que sai depois, com
  um traço no vão ancorando a diferença.
- O cabeçalho do Radar financeiro ganhou seletor de período: todo o período ou uma
  competência. O recorte vai na query (`?mes=AAAA-MM`), para sobreviver ao recarregar e
  poder ser mandado por link; um mês que não existe volta ao período inteiro, em vez de
  dar tela vazia. Com um mês só, os textos mudam — "no período" e "por mês" diriam o
  mesmo número com dois nomes.
- "De onde vem o dinheiro" não mostrava o aporte: R$ 514.799,60 entraram em 2026 e não
  apareciam em lugar nenhum do painel, porque o cálculo o tira das receitas
  extraordinárias e o exercício não o expunha. O exercício passou a expor `aporte`, e um
  teste confere que as quatro origens somam a receita do demonstrativo.

## O boleto da unidade, e quem pagou
- Nova tabela `servicos.boleto_competencia`: as verbas do boleto de cada mês. Com elas, duas
  leituras que o sistema não tinha saem por divisão — quantas unidades pagaram (receita de uma
  verba ÷ o valor dela no boleto) e quantas foram pontuais (desconto concedido ÷ desconto do
  boleto). Em outubro de 2026 as quatro verbas deram as mesmas 613 unidades, ao centavo, e o
  desconto deu 581: 42 unidades não pagaram (6,4%) e 94,8% das pagantes levaram o desconto.
- O cartão "por unidade" mostrava R$ 771,05, que é média de arrecadação e não corresponde a
  boleto nenhum — fica entre os R$ 764,15 de quem paga pontual e os R$ 849,06 de quem atrasa.
  Com o boleto cadastrado, o painel mostra o valor real, cheio e com desconto, e discrimina as
  verbas. Sem cadastro, continua a média, agora dita como tal.
- `medirAdesao` mede a discordância entre as verbas em vez de supô-las concordes, usa mediana
  para uma verba errada não arrastar o resultado, e devolve null quando não há o que dividir —
  zero pagantes seria lido como "ninguém pagou".
- Gráfico de linha da inadimplência mês a mês, com a média do período tracejada. O eixo não
  começa no zero: entre 6,3% e 8,7% a linha seria reta — e por isso o eixo fica escrito.
- As dez competências de 2026 foram cadastradas, então o cartão de inadimplência e a tabela
  acompanham o mês escolhido no seletor, em vez de aparecer só em outubro.

## Captura de notas: o repasse à contabilidade
- A captura passou a varrer também os enviados, filtrando pelo domínio da administradora, e
  grava em `repassado_em` quando o mesmo arquivo aparece num e-mail a ela. A pergunta que a
  caixa de entrada não respondia — desta nota que chegou, já mandei? — passa a ter resposta.
- Um repasse já gravado não é apagado quando a nota é relida da caixa de entrada.
- Leitor da ficha mensal da administradora (`ficha-siscar.ts`): extrai as verbas do boleto, o
  vencimento e o período da prestação de contas que vem junto. O aporte é identificado por
  exclusão, porque o nome muda com a obra.
- Os testes do boleto passaram a usar valores inventados, como o projeto exige. Os números
  reais ficam nos documentos e na observação de cada competência, que é onde cabem.
- A inadimplência ficou em dourado fixo. Ela não é superávit nem déficit: azul quando baixa
  diria que é coisa boa, e o único valor bom é zero.
- Corrigida a tabela recortada no celular. O complemento do título ia à direita com `float`,
  e um elemento com `overflow:auto` encolhe para não se sobrepor a um float: numa tela
  estreita sobravam vinte pixels para a tabela, que cortava o texto no meio da palavra em vez
  de rolar. O título passou a usar flex, e o complemento desce quando não cabe.
- As contas dentro de um grupo também viraram barras, medidas contra a maior do grupo, e
  abrem para os lançamentos. Conta com um lançamento só, de mesmo nome, não abre.
- O consumo abaixo de 100% passou a sair em azul, como o resultado positivo ao lado. Antes só
  o estouro tinha cor, e o mês bom ficava igual a um mês sem informação.
- "Meu perfil" saiu do menu da conta e foi para o menu lateral, em todos os perfis. O avatar
  do cabeçalho deixou de abrir menu: havia dois lugares para a mesma coisa, conforme o perfil.
  Regra 19 do CLAUDE.md atualizada.

## Tela do Gestor do sistema
- O gestor entra numa grade com todos os módulos, em vez da Visão geral. Ele entra para
  controlar a plataforma; a fila, a agenda e as pendências do Food Truck são do trabalho
  administrativo do dia, que não é o dele.
- A barra lateral sai em todas as telas do gestor: ela repetiria os destinos da grade num
  espaço mais apertado. "Sair" passa ao cabeçalho, e a logomarca volta para a grade.
- Regra 17 do CLAUDE.md atualizada, com o gestor como exceção, e o teste que a protege
  reescrito para cobrir os dois casos em vez de ser afrouxado.
- "Receitas acessórias de cobrança" passou a "Receitas extraordinárias de cobrança" no plano
  contábil, que é onde o nome antigo tinha sobrado — aparecia no balancete. Só o rótulo muda:
  o código 4.1.2 e os lançamentos continuam os mesmos. Um teste varre src e app e impede o
  nome antigo de voltar por uma tela nova.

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
