# Pendências

Atualizar ao concluir ou criar uma atividade. Indicar quem decide quando depende do proprietário.

## Aguardando decisão do proprietário
- [ ] Ativar a rotina de prazos do Food Truck em produção (falta automática às 16h, lembretes, expiração da fila) — `processarPrazos` não está agendada.
- [ ] Integração programática com a OpenAI: avaliar a proposta em [INTEGRACAO_OPENAI.md](INTEGRACAO_OPENAI.md) (envolve custo).
- [ ] Banco de homologação separado: hoje a pré-visualização da Vercel não tem banco próprio confirmado. Sugestão: ramo `homologacao` no Neon (sem custo no plano atual, a confirmar).
- [ ] Conta de teste "Administração (teste sintético)" (`teste-administracao@teste.invalid`) está ativa em produção: desativar?
- [ ] Coleta de CPF/RG e documentos da ficha: base legal (LGPD).
- [ ] Conteúdo oficial do site (textos, contatos, horários, fotos).

## Ações do proprietário
- [ ] Aplicar "Padronizar eventos existentes" em Configurações → Identidade visual dos eventos (conta Gestor do Sistema).
- [ ] Definir a categoria dos fornecedores do Google Agenda sem pista no título (ex.: "Nossa…", "Elizab…", "Jujuda…", "YAKIF…", "Albera…", "Don…").
- [ ] Testar um agendamento real de Food Truck e conferir o evento no Google Agenda.

## Técnicas
- [ ] Item próprio da Agenda Oficial no menu lateral (hoje fica em Configurações).
- [ ] Menu lateral destaca "Agenda" ao abrir `/admin/agenda-oficial`.
- [ ] Versionar a ciência do regulamento pelo fornecedor.
