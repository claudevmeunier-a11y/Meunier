# Status do projeto

Atualizado em 22/12/2026. As fases e os critérios de aceite estão em [ROADMAP.md](../ROADMAP.md); este documento mostra o estado prático de cada módulo em produção (https://goldenpark.eco.br).

| Módulo | Estado | Observação |
|---|---|---|
| Fundação (autenticação, organizações, permissões, auditoria, backup) | Em produção | Fase 1 aceita em 10/12/2026 |
| Site público e CMS | Em produção | Falta o conteúdo oficial completo |
| Portal do morador | Em produção | Visão geral da unidade, ficha completa (responsável, cônjuge, dependentes), comunicados, serviços online |
| Administração (painel, cadastros, unidades, usuários) | Em produção | Menu lateral único em todas as telas |
| Contratos | Em produção (parcial) | Ver ROADMAP, Fase 5 |
| Biblioteca documental | Em andamento | |
| Food Truck (Central administrativa, portal do fornecedor, fila, notificações por e-mail) | Em produção | Integração com o Google Agenda (publicação, cores, conciliação); ajustes na ficha (e-mail e retirada de entrega residencial) publicados no PR #221 |
| Agenda Oficial (Google Agenda) | Em produção | Padronização de cores dos eventos existentes, com vínculo por nome e telefone |
| Reservas | Em andamento | Depende da definição com o Sentinel |
| Financeiro do morador (prestação de contas) | Em produção | Envio mensal pela administração, com leitura do PDF da administradora |
| Financeiro gerencial e processos | Pendente | Fases 6 a 8 |
| Controle de frota | Em produção (parcial) | Painel e importação Drivvo publicados no PR #217; proteção de histórico e layout publicados no PR #218. Lançamento pelo portal, revisões e leitura de notas pendentes. Indicador de custo líquido publicado no PR #219. Cartão próprio na tela inicial publicado no PR #220; painel de custos simplificado em homologação. |
| Olívia e integrações | Pendente | Fase 10 |
| Gestor do Sistema (dashboard de governança) | Parcial | Recursos futuros no ROADMAP |

Banco de produção: migrações aplicadas até `0116_notificacoes_food_truck.sql` (conferir em `public.schema_migrations` antes de aplicar novas).
