# Changelog

## 26/12/2026 — Agente financeiro, fase 1: captura automática do e-mail
- Uma rotina diária lê, na caixa adm@, só os e-mails enviados a financeiro@ e contabilidade@siscarcondominios.com.br,
  sem mover nem apagar nada.
- O botão "Buscar notas no e-mail" passa a olhar também os enviados.
- Financeiro mostra os documentos a conferir; Notas fiscais mostra o que já foi à contabilidade.

## 26/12/2026 — Contratos: propostas registradas
- Melhorias sugeridas para o módulo de Contratos anotadas em PENDENCIAS. Sem mudança no sistema.


## 26/12/2026 — Backup diário automático
- Rotina no GitHub copia o banco de produção, cifra e guarda no Cloudflare R2 (14 dias; mensais sem
  prazo). Só passa a funcionar depois de cadastrados os três segredos.

## 26/12/2026 — Concordância com as Regras de uso em toda confirmação
- Agendar, confirmar vaga liberada pela fila e confirmar presença pelo link do e-mail passam a exigir
  "Li e concordo com as Regras de uso", com conferência no servidor.
- O link do agendamento abre a tela de Regras de uso (antes apontava para o PDF, que não existe).

## 26/12/2026 — Logo centralizada nos e-mails
- A logo fica ao centro do cabeçalho em todos os e-mails visuais do Food Truck. O lembrete de
  confirmação já era assim.
