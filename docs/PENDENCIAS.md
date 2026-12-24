# Pendências

Atualizar ao concluir ou criar uma atividade. Indicar quem decide quando depende do proprietário.

## Aguardando decisão do proprietário
- [ ] Ativar a rotina de prazos do Food Truck em produção (falta automática às 16h, lembretes, expiração da fila) — `processarPrazos` não está agendada.
- [ ] Conta de teste "Administração (teste sintético)" (`teste-administracao@teste.invalid`) está ativa em produção: desativar?
- [ ] Coleta de CPF/RG e documentos da ficha: base legal (LGPD).
- [ ] Conteúdo oficial do site (textos, contatos, horários, fotos).

## Ações do proprietário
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

## Técnicas
- [ ] Decidir com a diretoria: recapeamento asfáltico, construção/reforma e honorários de engenharia são custeio ou investimento.
- [ ] Item próprio da Agenda Oficial no menu lateral (hoje fica em Configurações).
- [ ] Menu lateral destaca "Agenda" ao abrir `/admin/agenda-oficial`.
- [ ] Versionar a ciência do regulamento pelo fornecedor.
