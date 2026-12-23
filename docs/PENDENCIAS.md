# Pendências

Atualizar ao concluir ou criar uma atividade. Indicar quem decide quando depende do proprietário.

## Aguardando decisão do proprietário
- [ ] Financeiro: definir qual conta recebe `financeiro.lancar` (envio do demonstrativo). Hoje nenhuma conta ativa tem essa permissão, e quem lança não pode publicar (segregação de funções).
- [ ] Ativar a rotina de prazos do Food Truck em produção (falta automática às 16h, lembretes, expiração da fila) — `processarPrazos` não está agendada.
- [ ] Conta de teste "Administração (teste sintético)" (`teste-administracao@teste.invalid`) está ativa em produção: desativar?
- [ ] Coleta de CPF/RG e documentos da ficha: base legal (LGPD).
- [ ] Conteúdo oficial do site (textos, contatos, horários, fotos).

## Ações do proprietário
- [ ] Cadastrar os 4 segredos `HOMOLOGACAO_*` no GitHub e rodar a ação "Preparar homologação" (ver HOMOLOGACAO.md).
- [ ] Configurar as variáveis do ambiente Preview na Vercel apontando para o ramo `homologacao`.
- [ ] Confirmar se o ramo `homologacao-portais-avaliacoes` (cópia da produção com dados reais, criado em 22/12 por outra sessão) ainda é usado; se não, apagar.
- [ ] Aplicar "Padronizar eventos existentes" em Configurações → Identidade visual dos eventos (conta Gestor do Sistema).
- [ ] Definir a categoria dos fornecedores do Google Agenda sem pista no título (ex.: "Nossa…", "Elizab…", "Jujuda…", "YAKIF…", "Albera…", "Don…").
- [ ] Testar um agendamento real de Food Truck e conferir o evento no Google Agenda.

## Técnicas
- [ ] Item próprio da Agenda Oficial no menu lateral (hoje fica em Configurações).
- [ ] Menu lateral destaca "Agenda" ao abrir `/admin/agenda-oficial`.
- [ ] Versionar a ciência do regulamento pelo fornecedor.
