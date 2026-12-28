# Changelog

## 2026-12-28 — Backup: credenciais restritas
- R2 pela API S3 com chave só do bucket; papel próprio no Neon; conferência após envio; limites e alerta; teste de restauração pelo GitHub. Ainda não publicado.

## 2026-12-28 — Subagentes sem terminal
- Os subagentes deixam de ter terminal e conectores: não publicam nem acessam produção. A sessão principal roda os comandos.

## 28/12/2026 — Colaboração entre IAs e subagentes tecnológicos
- Cinco subagentes em `.claude/agents/`, regras de delegação, fluxo de demandas por issue e modelos de issue e pull request. Sem mudança no sistema.

## 28/12/2026 — Fase 01: proteção
- Backup: falha passa a abrir issue no GitHub; política com RPO, RTO, acesso e retenção. CI sem execução repetida. Sem mudança no sistema, nas regras ou no banco.

## 27/12/2026 — Início Administrativo: piloto de padronização visual
- Início mais limpo: saudação, pendências reais, resumo da agenda de hoje e amanhã, atalhos compactos autorizados e setores previstos recolhidos. Cabeçalho institucional verde/dourado, temas claro e escuro. Sem mudança de dados, permissões ou agentes.
- Piloto em homologação; demais telas mantidas e expansão por etapas após aprovação.

## 27/12/2026 — Ficha Food Truck: e-mail e entrega residencial
- Administrativo pode alterar somente o e-mail de login do fornecedor na ficha, sem depender da gestão geral de usuários. Validação de vínculo e duplicidade, auditoria e invalidação de sessões/links antigos.
- Retirado o campo de entrega nas residências da ficha e da divulgação estruturada na Agenda Oficial. Dados históricos preservados; não altera eventos existentes em lote.

## 27/12/2026 — Controle de frota: cartão na tela inicial do Administrativo
- Novo cartão `Controle de frota` logo após o Administrativo, com acesso direto à tela da frota. Só aparece aos perfis com permissão de consulta; sem mudar permissões ou a constelação da Diretoria.

## 27/12/2026 — Controle de frota: valor líquido sem sinal negativo
- O cartão de saldo mostra Custo líquido quando os gastos superam as receitas e Receita líquida quando ocorre o contrário, com valor positivo. Os demais indicadores e o saldo de origem são preservados.
- Registradas as próximas etapas: lançamentos no portal e leitura de notas de abastecimento pelo agente.

## 27/12/2026 — Controle de frota: importação segura (publicada, PR #218)
- O histórico importado do Drivvo não é mais apagado: o arquivo completo é comparado com os registros existentes, e somente novos lançamentos são incluídos. Arquivos incompletos, divergentes ou com veículo/medidor incompatível são bloqueados. O lote é atômico.
- Tela reorganizada para computador e celular, com importação em destaque, orientações, confirmação do histórico completo e contagem de novos registros e preservados. Os lembretes continuam no Drivvo.

## 27/12/2026 — Controle de frota: painel do veículo
- Nova tela "Controle de frota" (Administrativo): escolha do veículo, saldo, distância, custo, receita
  e gráfico mensal.
- Importação do CSV do Drivvo; reimportar não duplica.

## 27/12/2026 — Veículos dos moradores dentro de "Minha unidade"
- O morador vê em "Minha unidade" os veículos cadastrados na própria casa.
- O botão saiu do menu. A administração chega ao cadastro por "Cadastros" > "Veículos dos moradores".

## 27/12/2026 — Financeiro: documentos do e-mail
- O botão "Buscar notas no e-mail" passa a olhar também os enviados a financeiro@ e
  contabilidade@siscarcondominios.com.br.
- Financeiro mostra os documentos a conferir; Notas fiscais mostra o que já foi à contabilidade.

## Painel do Setor de Obras (26/12/2026) — publicado
- Tela inicial do setor com calendário de vistorias e botões conforme a permissão da conta.

## 26/12/2026 — Requisitos de Documentos
- Registrados em PENDENCIAS para planejamento. Sem mudança no sistema.

## 26/12/2026 — Agendamento não depende do Google; fornecedores sem e-mail
- Se o Google Agenda falhar, a visita é reservada assim mesmo e a rotina do Food Truck publica o
  evento depois, sem duplicar. O fornecedor é avisado de que a agenda será atualizada mais tarde.
- Fornecedores: aviso e filtro "Sem e-mail real", para completar os cadastros antes de liberar o acesso.

## 26/12/2026 — Contratos: propostas registradas
- Melhorias sugeridas para o módulo de Contratos anotadas em PENDENCIAS. Sem mudança no sistema.


## Agenda de vistorias (26/12/2026) — publicada
- Setor de Obras: visitas semanais de obras, reformas e casas desabitadas, com registro em um toque.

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
