import type pg from 'pg';
import type { ChaveIcone } from '../site/areas';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO } from './departamentos';
import { indicadoresFoodTruck } from '../servicos/food_truck_central';

/**
 * Mapa de gestão do Golden Park: a associação inteira em uma tela, com um núcleo e um ramo por
 * módulo, cada ramo com os números daquele módulo.
 *
 * O estado de cada módulo é DERIVADO da configuração que manda na navegação, nunca escrito à mão
 * aqui. Um mapa com a lista própria de "o que está pronto" envelheceria no primeiro módulo
 * liberado, e passaria a anunciar como operacional algo que ninguém consegue abrir — exatamente o
 * que a regra 11 proíbe. Derivando, liberar um módulo no menu acende o ramo dele no mapa sozinho.
 */

export const ESTADOS_MODULO = ['ativo', 'pronto', 'planejado'] as const;
export type EstadoModulo = (typeof ESTADOS_MODULO)[number];

export const ROTULO_ESTADO: Record<EstadoModulo, string> = {
  ativo: 'Em operação',
  pronto: 'Em desenvolvimento',
  planejado: 'Previsto',
};

export type NumeroDoModulo = { rotulo: string; valor: number };

export type ModuloDoMapa = {
  id: string;
  nome: string;
  icone: ChaveIcone;
  /** Null quando não há tela para abrir: módulo previsto, ou pronto e fora do menu. */
  href: string | null;
  estado: EstadoModulo;
  resumo: string;
  numeros: NumeroDoModulo[];
};

/**
 * Módulos da Associação, numerados por importância para uma associação de moradores: primeiro o
 * que a associação faz todo dia e o que afeta todo mundo (Administrativo, Agenda, Morador,
 * Financeiro, Segurança, Manutenção), depois o que afeta parte dela (Obras, Jurídico, Patrimônio),
 * e por último os serviços de conveniência (Food Truck, Restaurante). A ordem é a numeração que
 * aparece no ramo e no painel.
 *
 * `telas` aponta para os ids da navegação do Administrativo que implementam o módulo; é por eles
 * que o estado é calculado.
 */
const MODULOS: readonly { id: string; nome: string; icone: ChaveIcone; resumo: string; telas: readonly string[] }[] = [
  { id: 'administrativo', nome: 'Administrativo', icone: 'doc', resumo: 'Ocorrências, unidades, comunicados, reservas, estoque e frota. Aprova as fichas e cuida dos agendamentos e das faltas.', telas: ['ocorrencias', 'unidades', 'comunicados', 'reservas', 'posse', 'estoque', 'frota'] },
  { id: 'agenda', nome: 'Agenda', icone: 'calendario', resumo: 'Eventos da associação e a agenda que o morador vê.', telas: ['agenda'] },
  { id: 'morador', nome: 'Morador', icone: 'pessoas', resumo: 'Portal do morador: comunicados, unidade, agenda e solicitações.', telas: [] },
  { id: 'financeiro', nome: 'Financeiro', icone: 'moeda', resumo: 'Arrecadação, tesouraria, notas fiscais e contratos.', telas: ['financeiro', 'contabilidade', 'tesouraria', 'notas_fiscais', 'contratos'] },
  { id: 'seguranca', nome: 'Segurança', icone: 'escudo', resumo: 'Portaria, controle de acesso e ocorrências de segurança.', telas: [] },
  { id: 'manutencao', nome: 'Manutenção', icone: 'ajustes', resumo: 'Chamados, preventivas e histórico das áreas comuns.', telas: [] },
  { id: 'obras', nome: 'Obras', icone: 'escudo', resumo: 'Projetos e acompanhamento de obras nas casas.', telas: ['obras'] },
  { id: 'juridico', nome: 'Jurídico', icone: 'cadeado', resumo: 'Documentos jurídicos das unidades e acompanhamento de processos.', telas: [] },
  { id: 'patrimonio', nome: 'Patrimônio', icone: 'pacote', resumo: 'Biblioteca e acervo de documentos da associação.', telas: ['biblioteca'] },
  { id: 'food_truck', nome: 'Food Truck', icone: 'food_truck', resumo: 'Cadastro, agendamento, confirmação, faltas, fila e avaliações.', telas: ['food_trucks'] },
  { id: 'restaurante', nome: 'Restaurante', icone: 'estrela', resumo: 'Agenda e operação do restaurante da associação.', telas: [] },
];

/**
 * O Administrativo está em operação por confirmação da diretoria em 25/12/2026: é o perfil que
 * aprova as fichas dos Food Trucks e cuida dos agendamentos e das faltas, e sem ele o Food Truck
 * não funcionaria. As telas dele ainda não estão no menu enxuto, então a derivação sozinha o
 * marcaria como previsto — o que seria falso.
 */
const EM_OPERACAO_CONFIRMADA = new Set(['administrativo']);

/**
 * Estado de um módulo: em operação quando alguma tela dele está liberada no menu, ou quando a
 * diretoria confirmou que o perfil já opera; previsto no resto. Ter código escrito não basta
 * (regra 11) — um módulo sem tela liberada e sem confirmação continua previsto.
 */
export function estadoDoModulo(telas: readonly string[], id: string): EstadoModulo {
  const liberadas = new Set(MENU_ADMINISTRATIVO_LIBERADO);
  if (telas.some((t) => liberadas.has(t))) return 'ativo';
  return EM_OPERACAO_CONFIRMADA.has(id) ? 'ativo' : 'planejado';
}

/** Endereço do módulo: só abre o que está liberado; o resto não vira link que leva a lugar nenhum. */
function enderecoDoModulo(telas: readonly string[], id: string, estado: EstadoModulo): string | null {
  if (id === 'administrativo') return estado === 'ativo' ? '/admin/painel' : null;
  if (estado !== 'ativo') return null;
  const liberadas = new Set(MENU_ADMINISTRATIVO_LIBERADO);
  const tela = telas.find((t) => liberadas.has(t));
  return DEPARTAMENTOS.administracao.navegacao.find((n) => n.id === tela)?.href ?? null;
}

/** A estrutura do mapa, sem números: pura, para a tela e os testes poderem conferir sem banco. */
export function estruturaDoMapa(): ModuloDoMapa[] {
  return MODULOS.map((m) => {
    const estado = estadoDoModulo(m.telas, m.id);
    return { id: m.id, nome: m.nome, icone: m.icone, estado, resumo: m.resumo, href: enderecoDoModulo(m.telas, m.id, estado), numeros: [] };
  });
}

/** Atalho próprio da tela inicial administrativa, sem acrescentar um setor à constelação da Diretoria. */
export function estruturaDoPainelAdministrativo(permissoes: ReadonlySet<string>): ModuloDoMapa[] {
  const modulos = estruturaDoMapa();
  const item = DEPARTAMENTOS.administracao.navegacao.find((n) => n.id === 'frota');
  // A liberação do atalho não concede acesso: o perfil precisa ter frota.ver efetiva.
  if (!item || !MENU_ADMINISTRATIVO_LIBERADO.includes(item.id) || !item.permissoes.some((p) => permissoes.has(p))) return modulos;
  modulos.splice(1, 0, {
    id: item.id, nome: item.rotulo, icone: item.icone, href: item.href, estado: 'ativo',
    resumo: 'Histórico dos veículos, abastecimentos, serviços e custos da frota.', numeros: [],
  });
  return modulos;
}

export type MapaDeGestao = {
  agenda: AgendaDoMapa;
  modulos: ModuloDoMapa[];
  emOperacao: number;
  total: number;
};

/**
 * O mapa com os números dos módulos que estão em operação.
 * Só o Food Truck tem números hoje, porque é o único módulo com movimento real. Os demais ficam
 * com o cartão sem número e com o estado escrito, em vez de um zero que pareceria indicador.
 */
export async function mapaDeGestao(
  pool: pg.Pool,
  ctx: Contexto,
  hoje: string,
  permissoes: ReadonlySet<string>,
): Promise<MapaDeGestao> {
  const modulos = estruturaDoPainelAdministrativo(permissoes);
  const ft = modulos.find((m) => m.id === 'food_truck');
  // Os números pedem a permissão do módulo. Quem não a tem vê o mapa com o cartão sem números,
  // em vez de um erro: a estrutura da associação não é informação restrita, os números dela são.
  if (ft && ft.estado === 'ativo' && permissoes.has('food_truck.gerenciar')) {
    ft.numeros = await numerosDoFoodTruck(pool, ctx, hoje);
  }
  const ag = modulos.find((m) => m.id === 'agenda');
  if (ag && ag.estado === 'ativo' && permissoes.has('agenda.ver')) {
    ag.numeros = await numerosDaAgenda(pool, ctx, hoje);
  }
  return {
    modulos,
    agenda: await agendaDoCentro(pool, ctx, hoje, permissoes),
    emOperacao: modulos.filter((m) => m.estado === 'ativo').length,
    total: modulos.length,
  };
}

/** Números do Food Truck para o cartão do mapa. Uma consulta só, somente leitura. */
async function numerosDoFoodTruck(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<NumeroDoModulo[]> {
  // Mesmos indicadores do painel do Food Truck: o mapa não inventa contagem própria, para os dois
  // lugares nunca mostrarem números diferentes do mesmo fato.
  const i = await indicadoresFoodTruck(pool, ctx, hoje);
  return [
    { rotulo: 'Fornecedores', valor: i.fornecedores },
    { rotulo: 'Visitas marcadas', valor: i.visitasAgendadas },
    { rotulo: 'Faltas a tratar', valor: i.faltasPendentes },
    { rotulo: 'Na fila', valor: i.naFila },
  ];
}


export type CalendarioDoMapa = {
  titulo: string;
  semanas: (number | null)[][];
  diaDeHoje: number;
};

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
export const CABECALHO_SEMANA: readonly string[] = DIAS_SEMANA;

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
] as const;

/**
 * O mês de `hoje` em semanas, para o calendário do centro do mapa.
 *
 * Monta a grade a partir da data em texto (AAAA-MM-DD), sem `new Date()` sobre ela: o fuso do
 * servidor não é o de São Paulo, e um `Date` construído do texto puxaria o dia para trás. Aqui o
 * dia 1 e o tamanho do mês saem de contas sobre os próprios números.
 */
export function calendarioDoMes(hoje: string): CalendarioDoMapa {
  const [ano, mes, dia] = hoje.split('-').map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const primeiroDiaSemana = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const celulas: (number | null)[] = [
    ...Array.from({ length: primeiroDiaSemana }, () => null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];
  while (celulas.length % 7 !== 0) celulas.push(null);
  const semanas: (number | null)[][] = [];
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));
  return { titulo: `${MESES[mes - 1]} de ${ano}`, semanas, diaDeHoje: dia };
}


export type CompromissoDoMapa = { data: string; quando: string; titulo: string };
export type AgendaDoMapa = { dia: string; diaSemana: string; mes: string; proximos: CompromissoDoMapa[] };

const DIAS_POR_EXTENSO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

/** O dia da semana de uma data AAAA-MM-DD, sem depender do fuso do servidor. */
function diaDaSemana(data: string): number {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** "hoje", "amanhã" ou "sáb 27": como o compromisso é anunciado na lista do centro. */
export function quandoEscrito(data: string, hoje: string): string {
  if (data === hoje) return 'hoje';
  const [a, m, d] = hoje.split('-').map(Number);
  const amanha = new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
  if (data === amanha) return 'amanhã';
  return `${DIAS_POR_EXTENSO[diaDaSemana(data)]} ${Number(data.slice(8, 10))}`;
}

/**
 * O centro do mapa: a data de hoje e os próximos compromissos da associação.
 *
 * O calendário é o que todos os setores têm em comum, mas um mês em branco não diz nada a quem
 * dirige. O que responde à pergunta da diretoria é o que vem pela frente, com nome — por isso a
 * lista reúne eventos da associação e visitas de Food Truck na mesma ordem de data.
 */
export async function agendaDoCentro(
  pool: pg.Pool,
  ctx: Contexto,
  hoje: string,
  permissoes: ReadonlySet<string>,
  somenteHojeEAmanha = false,
): Promise<AgendaDoMapa> {
  const [, mes, dia] = hoje.split('-').map(Number);
  const cabecalho = {
    dia: String(dia),
    diaSemana: DIAS_POR_EXTENSO[diaDaSemana(hoje)],
    mes: MESES_CURTOS[mes - 1],
  };
  if (!permissoes.has('agenda.ver')) return { ...cabecalho, proximos: [] };
  const linhas = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const r = await c.query(
      `SELECT data, titulo FROM (
         SELECT data, titulo FROM servicos.eventos_associacao
          WHERE data >= $1::date AND cancelado_em IS NULL
         UNION ALL
         SELECT data, 'Food Truck — ' || nome AS titulo FROM servicos.agendamentos_food_truck
          WHERE data >= $1::date AND estado IN ('agendada', 'confirmada')
       ) tudo
       WHERE (NOT $2::boolean OR data <= $1::date + 1)
       ORDER BY data, titulo
       LIMIT CASE WHEN $2::boolean THEN NULL ELSE 4 END`,
      [hoje, somenteHojeEAmanha],
    );
    return r.rows as { data: Date | string; titulo: string }[];
  });
  return {
    ...cabecalho,
    proximos: linhas.map((l) => {
      const data = typeof l.data === 'string' ? l.data.slice(0, 10) : l.data.toISOString().slice(0, 10);
      return { data, quando: quandoEscrito(data, hoje), titulo: l.titulo };
    }),
  };
}


/**
 * Números da Agenda. Só o que dá para contar de verdade: eventos marcados no mês e nos próximos
 * sete dias. Módulo sem fonte de número fica com o estado escrito e nenhum número — um zero ali
 * pareceria indicador, e seria mentira.
 */
async function numerosDaAgenda(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<NumeroDoModulo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const r = await c.query(
      `SELECT
         (SELECT count(*) FROM servicos.eventos_associacao
           WHERE cancelado_em IS NULL
             AND data >= date_trunc('month', $1::date)
             AND data < date_trunc('month', $1::date) + interval '1 month') AS no_mes,
         (SELECT count(*) FROM servicos.eventos_associacao
           WHERE cancelado_em IS NULL AND data >= $1::date AND data < $1::date + 7) AS na_semana`,
      [hoje],
    );
    const l = r.rows[0];
    return [
      { rotulo: 'Eventos no mês', valor: Number(l.no_mes) },
      { rotulo: 'Nos 7 dias', valor: Number(l.na_semana) },
    ];
  });
}
