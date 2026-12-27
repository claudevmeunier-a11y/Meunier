# Regras de negócio aprovadas

Somente regras aprovadas pela administração (diretoria). Alterar qualquer regra exige autorização expressa do proprietário, registrada aqui com a data.
A especificação completa fica em [PROMPT_MESTRE.md](../PROMPT_MESTRE.md); em conflito, ela prevalece. Os valores configuráveis (horários, prazos, vagas por categoria) ficam na Parametrização do sistema, não neste documento.

## Gerais
- É uma **associação**, não um condomínio: usar "associação" nos textos.
- Cada organização vê só os próprios dados. O Gestor do Sistema não acessa automaticamente dados financeiros, jurídicos, pessoais ou administrativos.
- Inclusões na ficha da unidade são validadas por outra pessoa. Quem escreve conteúdo no site não é quem publica.

## Food Truck (PROMPT_MESTRE §15 e decisões posteriores)
- A agenda oficial fica no **Google Agenda**, fonte de verdade usada nas demais agendas. O evento é publicado ao agendar.
- O nome do cadastro é o que aparece nos agendamentos. Eventos não levam logomarca; cardápio, Instagram e WhatsApp são links do cadastro.
- Cadastro: número de registro, CPF do responsável (obrigatório) e CNPJ (opcional para food truck, obrigatório para restaurante). O cadastro precisa estar aprovado para agendar.
- Não há bloqueio de agendamento por data (a regra de abril de 2027 foi cancelada). O limite de 90 dias fica para planejamento; agendamentos já feitos além de 90 dias permanecem.
- **Visita cancelada não conta** nos limites semanal e mensal (aprovado em dez/2026).
- Uma reserva por semana, sem teto mensal (dez/2026).
- Pedido de cadastro por e-mail (aprovado em 24/12/2026, desligado até a ativação): o fornecedor escreve para foodtruck@goldenpark.eco.br; o sistema cria a conta pendente e responde com link de primeiro acesso (nunca senha por e-mail). A ficha preenchida segue para **aprovação manual da Administração**; sem aprovação, não há agendamento. Limites: 1 pedido por remetente a cada 24 h e até 20 contas novas por dia; respostas automáticas, listas, remetentes não autenticados e o próprio domínio são ignorados.
- **Tipo principal** (aprovado em 25/12/2026): cada ficha declara de 1 a 2 tipos principais, da mesma lista de 39 tipos de comida. É o que o Food Truck **é**, não tudo o que vende — a lista `tipos_alimento` continua existindo para busca e divulgação, e não limita datas. Quem é dos dois (churros e pastéis) declara os dois e colide com os dois grupos, o que torna o exagero custoso em datas.
- **Um Food Truck de cada tipo principal por dia** (aprovado em 25/12/2026), olhando o dia inteiro e não a vaga: um churros na vaga de doce e um churros-e-pastéis na de salgado seriam dois churros na mesma noite. Fornecedores especiais ficam fora da regra, porque atendem em outro horário e outro lugar. Ficha sem tipo principal não bloqueia nem é bloqueada, de modo que a regra passa a valer conforme as fichas forem classificadas.
- **Vaga Diversos aberta à fila a 24 horas** (aprovado em 25/12/2026): a vaga Diversos fica vazia em dois de cada três dias, enquanto o salgado lota em quase metade. A 24 horas da visita, se nenhum fornecedor de Diversos a ocupou, ela é oferecida à fila daquela data — primeiro quem é de Diversos, depois salgado e doce **por ordem de chegada**. O agendamento é **direto**, não convocação: a 24 horas de distância, um prazo de 30 minutos passaria em branco e a vaga se perderia. O e-mail avisa que dá para cancelar sem penalidade; só não aparecer vira falta.
- Entrar na fila de espera **não** confere o tipo principal: o Food Truck do mesmo tipo pode cancelar, e aí a vaga é de quem está na fila. A regra vale na hora de marcar — convocação e promoção automática não chamam quem tem conflito na data.
- **Falta não aceita justificativa** (aprovado em 25/12/2026). A falta não pune quem não veio: pune quem não avisou. Furar o pneu às 14h não gera falta — basta cancelar até o horário limite, e cancelar nunca é falta. Justificativa com foto foi considerada e descartada: reabriria a negociação que o prazo fecha, obrigaria a Administração a julgar se a foto é daquele carro e daquele dia, e a mesma desculpa acabaria aceita para um e recusada para outro.
- **Anulação da punição pela Administração** (aprovado em 25/12/2026): para a emergência real, que existe e é rara, a Administração anula a punição caso a caso, com motivo obrigatório registrado em auditoria (`food_truck.punicao_anulada`). A visita continua no histórico como falta, porque foi o que aconteceu; o que se anula é a pena — o bloqueio sai e a falta deixa de contar para a severidade da próxima. Visitas que o bloqueio tenha cancelado não voltam sozinhas, porque a vaga pode já ter sido ocupada.
- **Primeiro acesso do fornecedor** (aprovado em 25/12/2026): as contas existem mas sem senha utilizável. O fornecedor informa o e-mail dele à Administração, que registra na ficha e envia o link de primeiro acesso — 72 horas, uso único, nenhuma senha por e-mail. Ele cria a senha, completa a ficha (inclusive o tipo principal) e aceita o regulamento; só depois da aprovação manual consegue agendar. Não se usa "Esqueci minha senha" como primeiro contato: o link dura 60 minutos e confunde quem nunca teve senha.
- O perfil Food Truck vê só a própria área: Visão geral, Agendamento, Histórico de visitas e Meu cadastro.
- Agendamento pela página inicial: escolher o dia no calendário e tocar em "Confirmar agendamento".

## Cores dos eventos no Google Agenda (dez/2026)
- Cores padrão: Food Truck salgado Tangerina · doce Flamingo · livre Manjericão · Restaurante Banana · Associação Mirtilo. A cor vigente é a salva em Identidade visual dos eventos; alteração só pelo Gestor do Sistema, com auditoria.
- No Food Truck vale a categoria cadastrada do fornecedor, mesmo quando ele ocupa a vaga livre.
- Hortifrutigranjeiros (ex.: "Cido verduras") são categoria Livre.
- Eventos existentes: a padronização muda só a cor. O fornecedor é reconhecido pelo nome no título; em segundo lugar, pelo telefone (WhatsApp) cadastrado no título ou na descrição, quando o número aponta para um único fornecedor.

## Financeiro do morador (dez/2026)
- O morador vê a prestação de contas mensal na mesma estrutura do demonstrativo do boleto, só com totais consolidados e só dos meses publicados (PROMPT_MESTRE §14).
- Envio do demonstrativo: conta da administração (adm@), pelo papel "Lançamento financeiro" (`financeiro.ver` + `financeiro.lancar`), decidido pelo proprietário em 23/12/2026. A gerência ainda não tem conta na plataforma.
- Quem lança o demonstrativo não é quem publica: a administradora envia o PDF mensal (`financeiro.lancar`) e a Diretoria publica (`financeiro.aprovar_fechamento`).
- Do PDF são guardados só os totais por conta, receita e grupo de despesa. Itens que identificariam um funcionário (rescisão, pensão, exames, bonificação, consignado) entram somados em uma linha.

## Reservas
Áreas: tênis 01–04, areia 01–04, Golden Gourmet e Golden Kids, conforme regras aprovadas (PROMPT_MESTRE §15). Não ativar reservas paralelas ao Sentinel sem definir integração ou migração.

## Processos de obra nas casas (provisório, a confirmar pelo dono)
- Só abre processo quem tem vínculo ativo com a casa; cada morador vê apenas os processos que abriu.
- Etapas: conferência (Obras) ↔ pendência (morador) ou parecer (Jurídico) → aprovado ou recusado → em execução → concluído.
- Quem aprova ou recusa é a Comissão de Obras (Estatuto arts. 50 e 53; RI XI.4); o Setor de Obras dá apoio técnico e registra a decisão.
- Projeto é obrigatório na abertura; ART/RRT é opcional e a falta aparece sinalizada para Obras.
- O Jurídico só vê os processos encaminhados a ele. Documentos e histórico não são apagados.
- O Setor de Obras tem duas frentes: fiscalização de obras e autorização de mudança (dono, 26/12/2026).

## Fiscalização de obras (Manual de infrações rev. 03 e guias de notificação)
- Sequência: orientação verbal (nova vistoria em 7 dias) → notificação de infração → multa → extrajudicial (só Jurídico).
- O prazo da notificação conta do recebimento protocolado, a partir do dia seguinte. Sem retirada em 3 dias úteis, AR no 4º.
- Multa: taxa vigente × 1 a 10, em dobro na reincidência; 10% de desconto até o vencimento (15 dias corridos da emissão,
  igual ao prazo de recurso); exige assinatura do Diretor Presidente; nova multa a cada 10 dias corridos sem sanar.
- Obras vê os próprios casos; o Jurídico vê os seus e os de Obras que chegaram à multa.
- Carnaval considerado segunda e terça-feira.

## Mudança (Guia da autorização de mudança rev. 02)
- Só em dia útil: segunda a quinta, 07h00 às 15h30; sexta, 07h00 às 15h00.

## Agenda de vistorias (Setor de Obras)
- Locais acompanhados: obra, reforma ou casa desabitada. Só quem tem `obras.processos`.
- Cada visita registrada marca a próxima para 7 dias depois (dia sem expediente passa para o próximo útil).
- Uma visita por local por dia. "Com pendência" abre a orientação verbal (itens OB), na mesma transação.
- Obra concluída ou casa ocupada sai da agenda; o histórico das visitas não é apagado.


## Controle de frota — importação Drivvo (publicada, PR #218)
- Exportar o histórico completo sem filtro, um CSV por veículo; guardar os originais. Importar lote com o mesmo tipo de medidor.
- Reimportação compara as ocorrências dos registros anteriores e inclui somente os novos, preservando dados locais. Se faltar um lançamento ou houver divergência, rejeitar o lote inteiro; não substituir o histórico ou duplicar registros para encobrir divergências. Conferir o arquivo original antes de corrigir lançamento retroativo.
- Nome/placa incompatíveis ou medidor divergente bloqueiam a gravação. Lembretes de IPVA/licenciamento ficam no Drivvo; os dados importados não comprovam pagamento bancário.

- Apresentação do resultado líquido (ajuste em homologação): mostrar custo líquido positivo se custo ≥ receita; se receita > custo, mostrar receita líquida positiva. O saldo calculado permanece receita menos custo, sem mudança dos registros ou das regras de cálculo.


## Food Truck — ajuste de ficha (27/12/2026)
- O Administrativo pode editar o e-mail de login diretamente na ficha do fornecedor vinculado e ativo; não recebe gestão geral de usuários. Validar endereço e duplicidade, registrar auditoria e invalidar sessões/links antigos quando o endereço muda. Contas com outros papéis requerem gestão de usuários; senha, ficha e visitas não mudam.
- Retirar informação estruturada de entrega nas residências na ficha e divulgação da Agenda. Preservar o dado legado no banco, sem exibir ou sobrescrever nos novos salvamentos; não alterar eventos externos já publicados em lote.


- Frota (decisão 27/12): por se tratar de veículos operacionais da associação, o painel mostra apenas custo bruto e distância/horas de uso, sem o cartão de receita ou resultado líquido redundante. A retirada do botão de importação do Drivvo é visual; o histórico já existente e o serviço protegido de importação permanecem para eventual recuperação administrada. Nenhum lançamento histórico é excluído.
