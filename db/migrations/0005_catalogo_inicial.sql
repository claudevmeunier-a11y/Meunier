-- 0005 | Catálogo inicial: módulos, dependências, planos, permissões e conflitos.
-- Dados de referência, sem informação de clientes.

INSERT INTO plataforma.modulos (codigo, nome, descricao) VALUES
 ('site_publico',       'Site público',          'Site institucional e navegação pública'),
 ('portal_morador',     'Portal do morador',     'Portal autenticado do morador'),
 ('cadastro_basico',    'Cadastro básico',       'Cadastro essencial de unidades e pessoas'),
 ('comunicados',        'Comunicados',           'Comunicados internos'),
 ('agenda',             'Agenda',                'Agenda e eventos internos'),
 ('biblioteca_basica',  'Biblioteca básica',     'Biblioteca pública do condomínio'),
 ('notificacoes',       'Notificações internas', 'Notificações dentro da plataforma'),
 ('reservas',           'Reservas',              'Reservas de áreas comuns'),
 ('food_trucks',        'Food trucks',           'Agendamento de food trucks'),
 ('cadastro_avancado',  'Cadastro avançado',     'Ficha cadastral completa'),
 ('mudancas',           'Mudanças e saídas',     'Autorização de mudança e comunicado de saída'),
 ('contratos',          'Contratos',             'Gestão de contratos'),
 ('frota',              'Frotas e equipamentos', 'Veículos, equipamentos e abastecimentos'),
 ('infracoes',          'Infrações',             'Notificações de infração'),
 ('documentos',         'Documentos',            'Infraestrutura documental'),
 ('processos',          'Processos',             'Processos administrativos'),
 ('financeiro',         'Financeiro gerencial',  'Lançamentos e plano de contas'),
 ('orcamento',          'Orçamento',             'Orçamento anual e execução'),
 ('transparencia',      'Transparência',         'Painel consolidado para associados'),
 ('indicadores',        'Indicadores',           'Indicadores estratégicos'),
 ('olivia',             'Olívia',                'Assistente com IA'),
 ('automacoes',         'Automações',            'Automações avançadas');

INSERT INTO plataforma.modulo_dependencias (modulo, depende_de) VALUES
 ('reservas',          'portal_morador'),
 ('food_trucks',       'agenda'),
 ('comunicados',       'notificacoes'),
 ('cadastro_avancado', 'cadastro_basico'),
 ('mudancas',          'cadastro_avancado'),
 ('mudancas',          'documentos'),
 ('contratos',         'documentos'),
 ('processos',         'documentos'),
 ('infracoes',         'processos'),
 ('orcamento',         'financeiro'),
 ('transparencia',     'financeiro'),
 ('indicadores',       'financeiro'),
 ('olivia',            'documentos'),
 ('automacoes',        'notificacoes');

INSERT INTO plataforma.planos (codigo, nome) VALUES
 ('essencial',    'Meunier Essencial'),
 ('gestao',       'Meunier Gestão'),
 ('intelligence', 'Meunier Intelligence');

INSERT INTO plataforma.plano_modulos (plano, modulo)
SELECT 'essencial', m FROM unnest(ARRAY[
 'site_publico','portal_morador','cadastro_basico','comunicados',
 'agenda','biblioteca_basica','notificacoes']) AS m;

INSERT INTO plataforma.plano_modulos (plano, modulo)
SELECT 'gestao', m FROM unnest(ARRAY[
 'site_publico','portal_morador','cadastro_basico','comunicados',
 'agenda','biblioteca_basica','notificacoes',
 'reservas','food_trucks','cadastro_avancado','mudancas','contratos',
 'frota','infracoes','documentos','processos']) AS m;

INSERT INTO plataforma.plano_modulos (plano, modulo)
SELECT 'intelligence', m FROM unnest(ARRAY[
 'site_publico','portal_morador','cadastro_basico','comunicados',
 'agenda','biblioteca_basica','notificacoes',
 'reservas','food_trucks','cadastro_avancado','mudancas','contratos',
 'frota','infracoes','documentos','processos',
 'financeiro','orcamento','transparencia','indicadores','olivia','automacoes']) AS m;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('org.ver',                       NULL,         'Ver dados da organização'),
 ('org.configurar',                NULL,         'Alterar configurações e identidade visual'),
 ('usuarios.ver',                  NULL,         'Ver participantes'),
 ('usuarios.gerenciar',            NULL,         'Adicionar e desativar participantes'),
 ('papeis.gerenciar',              NULL,         'Gerenciar papéis'),
 ('auditoria.ver',                 NULL,         'Consultar a trilha de auditoria'),
 ('modulos.ver',                   NULL,         'Ver módulos habilitados'),
 ('exportacao.solicitar',          NULL,         'Solicitar exportação dos dados da organização'),
 ('financeiro.ver',                'financeiro', 'Ver lançamentos'),
 ('financeiro.lancar',             'financeiro', 'Registrar lançamentos'),
 ('financeiro.aprovar_fechamento', 'financeiro', 'Aprovar fechamento mensal');

-- Quem lança despesas não aprova o fechamento, e vice-versa.
INSERT INTO identidade.conflitos_permissao (a, b) VALUES
 ('financeiro.aprovar_fechamento', 'financeiro.lancar');
