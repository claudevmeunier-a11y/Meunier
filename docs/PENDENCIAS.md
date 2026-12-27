# Pendências

Atualizar ao concluir ou criar uma atividade. Indicar quem decide quando depende do proprietário.

## Aguardando decisão do proprietário
- [ ] Conferir na Vercel se `CRON_SECRET` está definido em Production. Verificado em 25/12/2026: a
  rotina **está** agendada no `vercel.json` (de hora em hora, das 10h às 18h) — a pendência antiga
  dizia o contrário e estava errada. Sem `CRON_SECRET`, porém, a rota responde 401 e nada roda, e
  só quem tem acesso à Vercel pode confirmar isso.
- [ ] Conta de teste "Administração (teste sintético)" (`teste-administracao@teste.invalid`) está ativa em produção: desativar?
- [ ] Coleta de CPF/RG e documentos da ficha: base legal (LGPD).
- [ ] Conteúdo oficial do site (textos, contatos, horários, fotos).

## Ações do proprietário
- [ ] **Backup:** cadastrar `BACKUP_DATABASE_URL`, `MEUNIER_CHAVE_BACKUP` e `R2_TOKEN` no GitHub e rodar
  "Backup diário" uma vez (ver BACKUP_RECUPERACAO.md). Sem isso, nenhuma cópia é feita.
- [ ] Depois da primeira cópia, testar a restauração em base separada.
- [ ] Ativar o pedido de cadastro de Food Truck por e-mail (código pronto e desligado):
  1. No Zoho, criar o apelido foodtruck@goldenpark.eco.br na caixa adm@.
  2. No Zoho (Developer Space / integrações), criar o aviso automático (webhook) de e-mails recebidos nesse apelido para `https://goldenpark.eco.br/api/food-truck/pedido-cadastro`, com o token. Se o plano não tiver webhook, avisar o Claude Code para usar consulta periódica.
  3. Na Vercel (Production): `MEUNIER_FT_EMAIL_TOKEN` (sequência longa e aleatória), `MEUNIER_FT_EMAIL_ENDERECO=foodtruck@goldenpark.eco.br` e, por último, `MEUNIER_FT_CADASTRO_EMAIL=1`.
  4. Aplicar a migração 0126 em produção (com autorização) e fazer um teste com um e-mail real do proprietário para conferir o formato do aviso do Zoho.
- [ ] Cadastrar os 4 segredos `HOMOLOGACAO_*` no GitHub e rodar a ação "Preparar homologação" (ver HOMOLOGACAO.md).
- [ ] Configurar as variáveis do ambiente Preview na Vercel apontando para o ramo `homologacao`.
- [ ] Confirmar se o ramo `homologacao-portais-avaliacoes` (cópia da produção com dados reais, criado em 22/12 por outra sessão) ainda é usado; se não, apagar.
- [ ] Aplicar "Padronizar eventos existentes" em Configurações → Identidade visual dos eventos (conta Gestor do Sistema).
- [ ] Definir a categoria dos fornecedores do Google Agenda sem pista no título (ex.: "Nossa…", "Elizab…", "Jujuda…", "YAKIF…", "Albera…", "Don…").
- [ ] Testar um agendamento real de Food Truck e conferir o evento no Google Agenda.
- [ ] A confirmação de presença começa em **01/02/2027** (parâmetro `confirmacao_desde` em
  produção). Até lá, por decisão de negócio, **não** há lembrete nem falta automática: o último
  lembrete registrado é de 20/12/2026 e isso é o esperado, não uma falha. Conferir a rotina de
  verdade só será possível depois dessa data.

## Decisões já tomadas (não reabrir sem motivo)
- **As Regras de uso são o regulamento do Food Truck** (decisão do dono em 25/12/2026). Não há PDF
  a receber: o texto vive no sistema, aparece no login do Food Truck e no menu do Food Truck do Administrativo (26/12/2026) e o fornecedor
  dá ciência no agendamento. Os números vêm da Parametrização; o texto muda no código.

## Técnicas
- [ ] Levar o padrão de painel escuro em blocos (DESIGN_SYSTEM seção 18) às telas do Administrativo,
  Food Truck e Morador, com cada setor abrindo no painel da própria ferramenta. Aprovado pelo dono
  em 25/12/2026; é alteração grande, uma fase só para ela.
- [ ] Decidir se `npm run build` entra na lista de comandos obrigatórios do CLAUDE.md. Em 25/12/2026
  um import com extensão `.js` passou pelo `npm test` e pelo `npm run typecheck` e quebrou o build
  da Vercel: só o build pega esse tipo de erro.
- [ ] Decidir com a diretoria: recapeamento asfáltico, construção/reforma e honorários de engenharia são custeio ou investimento.
- [ ] Item próprio da Agenda Oficial no menu lateral (hoje fica em Configurações).
- [ ] Menu lateral destaca "Agenda" ao abrir `/admin/agenda-oficial`.
- [ ] Versionar a ciência das Regras de uso pelo fornecedor: guardar qual versão do texto ele
  aceitou, e não só a data. Hoje fica `regulamento_aceito_em` na ficha e o aceite no agendamento;
  se o texto mudar, não há como saber qual versão cada um viu.

## Processos de obra
- [x] Migração 0136 aplicada em produção (26/12/2026).
- [ ] Confirmar etapas, documentos obrigatórios e com validade, casos que vão ao Jurídico e prazos.
- [ ] Decidir se haverá aviso por e-mail ao morador a cada mudança de etapa.

- [x] Migração 0137 aplicada em produção (26/12/2026).
- [x] Agenda de vistorias publicada, com a migração 0138 (26/12/2026).
- [ ] Criar o login com perfil Setor de Obras (nenhuma conta tem o perfil).
- [x] Painel do Setor de Obras publicado (26/12/2026).
- [ ] Definir com Documentos e Arquivos o fechamento do arquivo na saída do morador.
  Vistorias, revisão semanal e e-mail de pendências seguem normais (sem congelamento).
- [ ] Confirmar a aprovação do Manual de infrações rev. 03 (o PDF recebido está sem data e assinaturas).
- [ ] Conferir o registro CAU de quem assina: os formulários trazem duas grafias diferentes.
- [ ] Decidir se o sistema deve gerar as notificações oficiais (2 vias) e a autorização de mudança.
- [ ] Autorização de mudança: incluir transportadora e placa do veículo no pedido.

## Agente financeiro
Decisão do dono (27/12/2026): só o agente Administrativo lê a caixa adm@ e repassa ao Financeiro o que
for financeiro. Não criar leitura automática da caixa no Financeiro (risco de leitura dupla).
- [ ] Criar o repasse Administrativo → Financeiro (ainda não existe).
- [ ] Lançar pagamentos e notas fiscais, com conferência.
- [ ] Balancete do mês e projeção de pagamentos.
- [ ] O botão "Buscar notas no e-mail" continua lendo a caixa: retirar quando o repasse existir?
- [ ] O botão vale para qualquer organização com o módulo, mas a caixa é só a do Golden Park:
  restringir a `MEUNIER_ORG_ID` antes de entrar um segundo cliente.

## Contratos (propostas do trabalho jurídico, 26/12/2026)
Sugestões registradas a pedido do proprietário. Nenhuma está aprovada como fase: não implementar sem
aprovação. O módulo já tem cadastro com PDF cifrado, alertas de 60 e 30 dias e leitura do vencimento
em PDF com texto.

- [ ] Guardar o prazo de aviso de não renovação e a renovação automática (hoje o módulo parte de
  contratos sem renovação automática), com alertas sobre esse prazo e também aos 7 dias.
- [ ] Situação das assinaturas (partes e testemunhas): contrato só "regular" com o PDF assinado.
- [ ] Ler vencimento de PDF digitalizado (imagem). Avaliar dependência e custo antes.
- [ ] Campos de risco: multa rescisória e equipamentos em comodato.
- [ ] Vários anexos por contrato: versões, aditivos e a ata que aprovou.
- [ ] Lista semanal de pendências de contratos para a administração.
- [ ] Prazos judiciais (audiências e intimações), com alerta, para evitar revelia.

## Para planejar: Documentos e arquivo (requisitos de 26/12/2026, sem fase aprovada)
Levantados pelo agente de Documentos e Arquivos. Registrar não autoriza implementar.
- [ ] Controle de entrada e saída de documentos (data, documento, de/para, assinaturas, digitalização, anexo, gaveta/pasta, situação).
- [ ] Arquivo físico: localização nos armários de Obras (G01-G18) e Jurídico (J01-J18).
- [ ] Dupla conferência de assinaturas antes de arquivar, com "Arquivado por" e data no rodapé; faltando, volta às pendências com o motivo. Dúvida de leitura vai só ao responsável.
- [ ] Pendências por setor (Golden Gourmet, Jurídico/Contratos, Obras, Administrativo) com baixa; um e-mail semanal, segunda às 7h30, com urgentes e vencidos destacados.
- [ ] Alertas de vencimento (60, 30 e 7 dias). O setor decide conteúdo e vencimento; o arquivo guarda e cobra.
- [ ] Padrão documental: A4, logo padrão, revisão no rodapé, biblioteca do site como versão oficial.
- [ ] Sigilo: e-mails sem senhas, CPF, saúde, inadimplência ou nomes; mensagens à administração não informam a fonte da consulta.
- [ ] Saída de morador sem papel: aviso de saída; vistoria de 8 itens (conforme, não, não se aplica; observação, foto, pendências, prazo, nova visita, assinaturas); devolução de TAGs e acessos; declaração de débitos com valores e datas (acesso restrito); relatório de ocorrências; termos do Jurídico. Depende da API financeira da administração; até lá, segue no papel.


## Controle de frota — próximas etapas (pleito do proprietário, 27/12/2026)
- [ ] Lançamentos ponto a ponto no próprio portal: abastecimentos, manutenções, outras despesas e leituras. Registrar veículo/identificador, data, odômetro (km) ou horímetro (h), tipo, fornecedor, descrição, valor e documento. Preservar histórico do Drivvo; distinguir lançamento manual, importação legada e nota processada pelo agente. O botão de importação sai da tela inicial da frota por decisão do proprietário; manter serviço legado/testes como recuperação administrada. Quando o proprietário precisar de nova importação Drivvo, enviará o CSV pelo chat e solicitará o lançamento ao agente, que usará o serviço seguro sem alterar o código para cada importação. Usar CSV completo, validar identidade do veículo e preservar todo o histórico; não executar importações reais de teste.
- [ ] Agente Administrativo: receber e-mail com nota de abastecimento, manutenção ou outra despesa de veículo; identificar o assunto e encaminhar as informações e o documento original ao Agente de Controle de Frota. O Agente de Controle de Frota é o único responsável por validar e registrar o lançamento: data, fornecedor, identificação fiscal, descrição, valor, veículo/placa e quilometragem. O proprietário informou que as notas de abastecimento já trazem km e que a administração anota a quilometragem nas outras notas; reconhecer a anotação legível, não inventar medição. Para abastecimento, extrair litros, combustível e preço unitário quando constarem. Para máquinas, identificar horímetro. Validar vínculo e valores; deduplicar chave fiscal/documento, inclusive contra lançamentos manuais. Lançamento automático no sistema apenas com veículo e informações identificados sem divergência; encaminhar ausências, duplicidades ou dúvidas para conferência. Anexar documento original, origem e auditoria; separar lançamento de comprovação de pagamento. Usar a única leitura da caixa adm@ pelo agente Administrativo, sem leitura paralela pelo Financeiro ou pelo Controle de Frota. O Administrativo não efetua lançamentos de frota.
- [ ] Definir os critérios de aceite e permissões, além do fluxo de revisão/estorno, antes de habilitar lançamentos automáticos reais. Fase futura; não implementada nesta correção visual.

- [ ] **Implantação da automação (orientação do proprietário, 27/12):** maximizar a automação em todos os setores. Na frota, a nota de abastecimento recebida por e-mail já traz placa, quilometragem, litragem e valor; encaminhar dados e nota ao Agente de Controle de Frota, que lança automaticamente após validação e identificação inequívoca do veículo. Para manutenção, formalizar procedimento de anotação de placa e quilometragem na nota com o valor do serviço. No período inicial, o Agente de Controle de Frota lança com situação “A conferir” e o funcionário confere a leitura e o vínculo; acompanhar erros e duplicidades antes de evoluir para conferência somente de exceções. Definir e aprovar critérios de transição; não marcar como pago sem conciliação. Nenhum agente de e-mail foi ativado nesta fase visual.

- [ ] **Divisão de responsabilidade confirmada pelo proprietário (27/12, 12h57):** agente Administrativo é porta de entrada única da caixa de e-mail, classifica o assunto e encaminha informações e documento ao agente do setor; agente de Controle de Frota valida, deduplica e efetua o lançamento. Funcionário acompanha a conferência inicial. O proprietário informou que o processo de repasse e os agentes já existem e estão trabalhando no Claude Code. Não criar agentes paralelos nem reconstruir esse processo; verificar o contrato de integração existente e adequar somente os pontos de recepção/lançamento/conferência da plataforma em fase própria. Administrativo não escreve na frota.
