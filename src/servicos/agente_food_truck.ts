import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { ATIVO_SQL } from './food_truck_fornecedores';
import { JANELA_FALTAS_DIAS } from './food_truck_central';

/**
 * Agente do Food Truck: lê o setor e diz o que precisa de atenção hoje.
 *
 * Por que sem modelo de linguagem, por enquanto: tudo o que importa aqui é contável — fichas
 * paradas, documento faltando, fila esperando, dia sem fornecedor. Uma conta exata, que custa
 * nada e nunca inventa, serve melhor do que um texto gerado. A conversa em texto livre entra
 * depois, como camada por cima destes mesmos achados, se e quando a API for autorizada.
 *
 * Nenhum achado é escrito à mão: cada um sai de uma consulta ao banco e só aparece quando o
 * número é maior que zero. Setor sem problema não inventa problema.
 *
 * Só leitura. O agente não aprova, não cancela e não envia nada: ele aponta, e a pessoa decide.
 */

export type Gravidade = 'urgente' | 'atencao' | 'informe';

export type Achado = {
  chave: string;
  gravidade: Gravidade;
  titulo: string;
  /** O que fazer, em uma frase. */
  acao: string;
  quantidade: number;
  href: string;
};

export type BriefingFoodTruck = {
  /** Em ordem: o que é urgente primeiro. */
  achados: Achado[];
  /** Quando não há nenhum achado, a tela diz isto em vez de ficar vazia. */
  tudoEmDia: boolean;
  /** Dias dos próximos 14 sem nenhum fornecedor marcado. */
  diasVazios: string[];
};

const ORDEM: Record<Gravidade, number> = { urgente: 0, atencao: 1, informe: 2 };

/** Horizonte das perguntas sobre o futuro próximo. Duas semanas é o que a administração consegue agir. */
export const HORIZONTE_DIAS = 14;

export async function briefingFoodTruck(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<BriefingFoodTruck> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');

    const r = await c.query(
      `SELECT
         (SELECT count(*) FROM servicos.fichas_food_truck f WHERE f.situacao_cadastro = 'em_analise') AS em_analise,
         (SELECT count(*) FROM servicos.fichas_food_truck f WHERE f.situacao_cadastro = 'correcao') AS correcao,
         (SELECT count(*) FROM servicos.fichas_food_truck f
           WHERE f.documento IS NULL AND f.situacao_cadastro = 'aprovado' AND ${ATIVO_SQL}) AS sem_documento,
         (SELECT count(*) FROM servicos.agendamentos_food_truck
           WHERE estado = 'confirmada' AND data <= $1::date AND data >= ($1::date - $2::int)
             AND presenca_registrada_em IS NULL
             AND data >= coalesce((SELECT confirmacao_desde FROM servicos.parametros_food_truck), '-infinity'::date)) AS faltas,
         (SELECT count(*) FROM servicos.fila_espera_food_truck
           WHERE estado = 'convocada' AND prazo_em < now()) AS convocada_vencida,
         (SELECT count(*) FROM servicos.fila_espera_food_truck
           WHERE estado = 'aguardando' AND data >= $1::date) AS aguardando,
         (SELECT count(*) FROM servicos.agendamentos_food_truck
           WHERE estado IN ('agendada','confirmada') AND data = $1::date + 1) AS amanha`,
      [hoje, JANELA_FALTAS_DIAS],
    );
    const l = r.rows[0];

    // Dias sem nenhum fornecedor marcado nas próximas duas semanas. A pergunta que a
    // administração faz é "que dia vai ficar sem food truck?", e ela não estava respondida
    // em lugar nenhum do sistema.
    const v = await c.query(
      `SELECT to_char(d.dia, 'YYYY-MM-DD') AS dia
         FROM generate_series($1::date, $1::date + $2::int, interval '1 day') AS d(dia)
        WHERE NOT EXISTS (
          SELECT 1 FROM servicos.agendamentos_food_truck a
           WHERE a.data = d.dia AND a.estado IN ('agendada','confirmada'))
        ORDER BY d.dia`,
      [hoje, HORIZONTE_DIAS],
    );
    const diasVazios = v.rows.map((x) => x.dia as string);

    const candidatos: Achado[] = [
      {
        chave: 'em_analise', gravidade: 'urgente',
        titulo: 'ficha aguardando aprovação',
        acao: 'O fornecedor não consegue agendar enquanto a ficha não for aprovada.',
        quantidade: Number(l.em_analise), href: '/admin/food-truck/fornecedores?operacional=em_analise',
      },
      {
        chave: 'convocada_vencida', gravidade: 'urgente',
        titulo: 'convocação da fila com prazo vencido',
        acao: 'A vaga está presa: ou o fornecedor confirma, ou ela volta para a fila.',
        quantidade: Number(l.convocada_vencida), href: '/admin/food-truck/fila',
      },
      {
        chave: 'faltas', gravidade: 'urgente',
        titulo: 'falta a tratar',
        acao: 'Confirmou e não compareceu: a administração decide se registra a falta.',
        quantidade: Number(l.faltas), href: '/admin/food-truck/comparecimento',
      },
      {
        chave: 'correcao', gravidade: 'atencao',
        titulo: 'ficha devolvida para correção',
        acao: 'Esperando o fornecedor corrigir. Vale cobrar se estiver parada há tempo.',
        quantidade: Number(l.correcao), href: '/admin/food-truck/fornecedores?operacional=correcao',
      },
      {
        chave: 'sem_documento', gravidade: 'atencao',
        titulo: 'fornecedor ativo sem documento',
        acao: 'Cadastro aprovado, mas sem o documento anexado.',
        quantidade: Number(l.sem_documento), href: '/admin/food-truck/fornecedores',
      },
      {
        chave: 'dias_vazios', gravidade: 'atencao',
        titulo: `dia sem nenhum food truck nos próximos ${HORIZONTE_DIAS} dias`,
        acao: 'Dá tempo de chamar alguém da fila ou abrir vaga.',
        quantidade: diasVazios.length, href: '/admin/food-truck?aba=agenda',
      },
      {
        chave: 'aguardando', gravidade: 'informe',
        titulo: 'fornecedor na fila de espera',
        acao: 'Entram sozinhos quando abrir vaga.',
        quantidade: Number(l.aguardando), href: '/admin/food-truck/fila',
      },
      {
        chave: 'amanha', gravidade: 'informe',
        titulo: 'visita marcada para amanhã',
        acao: 'Programação do dia seguinte.',
        quantidade: Number(l.amanha), href: '/admin/food-truck?aba=agenda',
      },
    ];

    const achados = candidatos
      .filter((a) => a.quantidade > 0)
      .sort((a, b) => ORDEM[a.gravidade] - ORDEM[b.gravidade] || b.quantidade - a.quantidade);

    // "Tudo em dia" é só sobre o que exige ação. Um informe não impede o setor de estar em dia.
    return { achados, diasVazios, tudoEmDia: !achados.some((a) => a.gravidade !== 'informe') };
  });
}

/** "3 fichas aguardando aprovação" — plural feito aqui, para a tela não montar frase. */
export function frase(a: Achado): string {
  const t = a.quantidade === 1 ? a.titulo : pluralizar(a.titulo);
  return `${a.quantidade} ${t}`;
}

function pluralizar(titulo: string): string {
  return titulo
    .split(' ')
    .map((p, i) => (i <= 1 ? plural(p) : p))
    .join(' ');
}

function plural(p: string): string {
  if (/[çs]ão$/.test(p)) return p.replace(/ão$/, 'ões');
  if (/[rzs]$/.test(p)) return `${p}es`;
  if (/l$/.test(p)) return p.replace(/l$/, 'is');
  if (/m$/.test(p)) return p.replace(/m$/, 'ns');
  if (/s$/.test(p)) return p;
  return `${p}s`;
}
