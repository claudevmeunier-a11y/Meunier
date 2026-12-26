import type pg from 'pg';
import { exigirCadastroAprovado } from './food_truck_aprovacao';
import { exigirRegulamentoAceito } from './regulamentos';
import { capacidadeDiaria, lerParametros, textoHorario, type ParametrosFoodTruck } from './food_truck_parametros';
import { comOrganizacao } from '../nucleo/db';
import { ErroLimite, ErroValidacao } from '../nucleo/erros';
import { ocupacaoFoodTruck, vagasRestantes } from './food_truck_ocupacao';
import { motivoJanelaFornecedor, regrasOficiaisAtivas } from './food_truck_janela';
import { fornecedorEspecialSQL } from './food_truck_especiais';
import { TIPOS_ALIMENTO } from './food_truck_ficha';

export const CATEGORIAS_FOOD_TRUCK = ['salgado', 'doce', 'livre'] as const;
export type CategoriaFoodTruck = (typeof CATEGORIAS_FOOD_TRUCK)[number];
export const categoriaValida = (c: string): c is CategoriaFoodTruck => (CATEGORIAS_FOOD_TRUCK as readonly string[]).includes(c);

/** Emoji do evento na agenda, por categoria. */
export const EMOJI_CATEGORIA: Record<CategoriaFoodTruck, string> = { salgado: '🥟', doce: '🍩', livre: '🛍️' };

const CATEGORIA_ROTULO: Record<CategoriaFoodTruck, string> = { salgado: 'salgado', doce: 'doce', livre: 'livre' };

const DATA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

/** Datas (YYYY-MM-DD) do domingo e do sábado da semana, e do primeiro e último dia do mês. */
export function intervalosDoLimite(data: string): { semanaIni: string; semanaFim: string; mesIni: string; mesFim: string } {
  const d = new Date(`${data}T00:00:00Z`);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const domingo = new Date(d.getTime() - d.getUTCDay() * 86400000);
  const sabado = new Date(domingo.getTime() + 6 * 86400000);
  const ano = d.getUTCFullYear();
  const mes = d.getUTCMonth();
  return {
    semanaIni: iso(domingo),
    semanaFim: iso(sabado),
    mesIni: iso(new Date(Date.UTC(ano, mes, 1))),
    mesFim: iso(new Date(Date.UTC(ano, mes + 1, 0))),
  };
}

/** Uma reserva por pessoa por semana (domingo a sábado), sem teto mensal. */
async function motivoLimitesDaPessoa(c: pg.PoolClient, organizacaoId: string, usuarioId: string, data: string): Promise<string | null> {
  const mesmoDia = (await c.query(
    `SELECT 1 FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND agendado_por = $2 AND data = $3 AND estado IN ('agendada','confirmada')`,
    [organizacaoId, usuarioId, data],
  )).rowCount;
  if (mesmoDia) return 'Você já possui uma visita agendada nesta data.';
  // Visita cancelada (pelo fornecedor ou pela Administração) não conta nos limites: dá para remarcar na mesma semana.
  // Visita liberada por falta de confirmação e falta continuam contando.
  const i = intervalosDoLimite(data);
  const semana = (await c.query(
    `SELECT count(*)::int AS total FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND agendado_por = $2 AND data BETWEEN $3 AND $4 AND estado <> 'cancelada'`,
    [organizacaoId, usuarioId, i.semanaIni, i.semanaFim],
  )).rows[0].total as number;
  if (semana >= 1) return 'Você já tem uma visita marcada nesta semana (domingo a sábado). Só é permitida 1 visita por semana.';
  return null;
}

/** A janela só entra em vigor na data oficial; reserva fixa é exclusiva da administração. */
export async function motivoJanelaAgendamento(c: pg.PoolClient, organizacaoId: string, usuarioId: string, data: string, p: ParametrosFoodTruck, hoje: string): Promise<string | null> {
  if (!regrasOficiaisAtivas(hoje, p.regrasOficiaisDesde)) return motivoJanelaFornecedor(hoje, data, 'avulso', p.regrasOficiaisDesde);
  const r = await c.query('SELECT modalidade_agendamento FROM servicos.fichas_food_truck WHERE organizacao_id=$1 AND usuario_id=$2', [organizacaoId, usuarioId]);
  return motivoJanelaFornecedor(hoje, data, r.rows[0]?.modalidade_agendamento ?? 'avulso', p.regrasOficiaisDesde);
}

export async function conferirJanelaAgendamento(c: pg.PoolClient, organizacaoId: string, usuarioId: string, data: string, p: ParametrosFoodTruck, hoje: string): Promise<void> {
  const motivo = await motivoJanelaAgendamento(c, organizacaoId, usuarioId, data, p, hoje);
  if (motivo) throw new ErroValidacao(motivo);
}

/**
 * Um Food Truck de cada tipo principal por dia, olhando o dia inteiro e não a vaga: um churros na
 * vaga de doce e um churros-e-pastéis na de salgado seriam dois churros na mesma noite. Fornecedores
 * especiais ficam fora, porque atendem em outro horário e outro lugar. Ficha sem tipo principal não
 * bloqueia ninguém nem é bloqueada — a regra só vale conforme as fichas forem classificadas.
 */
export function tipoPrincipalOcupadoSQL(organizacao: string, usuario: string, data: string): string {
  return `EXISTS (
    SELECT 1 FROM servicos.fichas_food_truck eu
      JOIN servicos.agendamentos_food_truck a
        ON a.organizacao_id = eu.organizacao_id AND a.data = ${data} AND a.estado IN ('agendada','confirmada')
       AND a.agendado_por <> eu.usuario_id
      JOIN servicos.fichas_food_truck outro
        ON outro.organizacao_id = a.organizacao_id AND outro.usuario_id = a.agendado_por
     WHERE eu.organizacao_id = ${organizacao} AND eu.usuario_id = ${usuario}
       AND outro.tipos_principais && eu.tipos_principais
       AND NOT ${fornecedorEspecialSQL('outro.organizacao_id', 'outro.usuario_id', 'outro.nome')}
  )`;
}

async function motivoTipoPrincipalNoDia(c: pg.PoolClient, organizacaoId: string, usuarioId: string, data: string): Promise<string | null> {
  const r = await c.query(
    `SELECT DISTINCT t.tipo
       FROM servicos.fichas_food_truck eu
       JOIN servicos.agendamentos_food_truck a
         ON a.organizacao_id = eu.organizacao_id AND a.data = $3 AND a.estado IN ('agendada','confirmada')
        AND a.agendado_por <> eu.usuario_id
       JOIN servicos.fichas_food_truck outro
         ON outro.organizacao_id = a.organizacao_id AND outro.usuario_id = a.agendado_por
       JOIN LATERAL unnest(outro.tipos_principais) AS t(tipo) ON t.tipo = ANY (eu.tipos_principais)
      WHERE eu.organizacao_id = $1 AND eu.usuario_id = $2
        AND NOT ${fornecedorEspecialSQL('outro.organizacao_id', 'outro.usuario_id', 'outro.nome')}`,
    [organizacaoId, usuarioId, data],
  );
  if (r.rowCount === 0) return null;
  const rotulo = TIPOS_ALIMENTO[r.rows[0].tipo as keyof typeof TIPOS_ALIMENTO] ?? r.rows[0].tipo;
  return `Esta data já tem um Food Truck de ${rotulo}. Para dar variedade aos moradores, só entra um de cada tipo por dia. Escolha outra data.`;
}

/** A interface consulta exatamente os mesmos limites aplicados ao salvar uma visita. */
export async function motivoLimiteAgendamentoFoodTruck(pool: pg.Pool, organizacaoId: string, usuarioId: string, data: string, p: ParametrosFoodTruck, hoje = new Date().toLocaleDateString('en-CA', {timeZone:'America/Sao_Paulo'})): Promise<string | null> {
  return comOrganizacao(pool, organizacaoId, async (c) => (await motivoJanelaAgendamento(c, organizacaoId, usuarioId, data, p, hoje))
    ?? (await motivoLimitesDaPessoa(c, organizacaoId, usuarioId, data))
    ?? motivoTipoPrincipalNoDia(c, organizacaoId, usuarioId, data));
}

/** Validação obrigatória no servidor, inclusive na confirmação de uma vaga da fila. */
export async function conferirLimitesDaPessoa(
  c: pg.PoolClient, organizacaoId: string, usuarioId: string, data: string, _p: ParametrosFoodTruck,
  opcoes: { conferirTipoPrincipal?: boolean } = {},
): Promise<void> {
  // A trava por fornecedor impede duas reservas simultâneas em dias diferentes da mesma semana.
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck_pessoa:${organizacaoId}:${usuarioId}`]);
  // Entrar na fila não confere o tipo principal: o Food Truck do mesmo tipo pode cancelar, e aí a vaga
  // é dele. A regra vale na hora de marcar — convocação e promoção automática não o chamam enquanto houver conflito.
  const motivo = (await motivoLimitesDaPessoa(c, organizacaoId, usuarioId, data))
    ?? (opcoes.conferirTipoPrincipal === false ? null : await motivoTipoPrincipalNoDia(c, organizacaoId, usuarioId, data));
  if (motivo) throw new ErroValidacao(motivo);
}

/**
 * Marca a visita. A trava por organização e data impede duas marcações simultâneas
 * de estourarem o limite. Retorna o id do agendamento.
 */
export async function agendarFoodTruck(
  pool: pg.Pool,
  organizacaoId: string,
  p: {
    data: string;
    categoria: CategoriaFoodTruck;
    nome: string;
    agendadoPor: string;
    /** Momento do pedido (padrão: agora). */
    agora?: Date;
    /** Cria o evento na agenda; se falhar, a marcação vale e a publicação é tentada depois pela rotina. */
    criarEvento?: (dados: { titulo: string; data: string; descricao: string }) => Promise<string>;
  },
): Promise<string> {
  if (!DATA_VALIDA.test(p.data)) throw new ErroValidacao('Data inválida');
  if (!categoriaValida(p.categoria)) throw new ErroValidacao('Categoria inválida');
  const nome = p.nome.trim();
  if (nome.length < 1 || nome.length > 200) throw new ErroValidacao('Informe o nome do Food Truck');

  return comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${p.data}`]);
    const bloqueio = (await c.query(
      `SELECT to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck
        WHERE organizacao_id = $1 AND usuario_id = $2 AND bloqueado_ate >= $3::date`,
      // Durante o bloqueio não há novos agendamentos, nem para datas depois do fim dele.
      [organizacaoId, p.agendadoPor, (p.agora ?? new Date()).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })],
    )).rows[0];
    if (bloqueio) throw new ErroValidacao(`Seu Food Truck está bloqueado para novos agendamentos até ${String(bloqueio.ate).split('-').reverse().join('/')}, por faltas.`);
    await exigirCadastroAprovado(c, organizacaoId, p.agendadoPor);
    await exigirRegulamentoAceito(c, organizacaoId, p.agendadoPor);
    const parametros = await lerParametros(c, organizacaoId);
    await conferirJanelaAgendamento(c, organizacaoId, p.agendadoPor, p.data, parametros, (p.agora ?? new Date()).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
    await conferirLimitesDaPessoa(c, organizacaoId, p.agendadoPor, p.data, parametros);
    // Vagas reservadas para convocados da fila (com prazo ainda aberto) também contam como ocupadas.
    const ocupadas = (await ocupacaoFoodTruck(c, organizacaoId, p.data, p.data))[p.data];
    if (vagasRestantes(parametros.vagas, ocupadas)[p.categoria] <= 0) {
      throw new ErroLimite('Não há vaga disponível nesta data conforme a capacidade e as categorias das Regras de uso. Escolha outra data.');
    }
    // Evento existente no Google com a mesma ficha e data também ocupa uma visita.
    const compromissoGoogle = await c.query(
      `SELECT 1 FROM servicos.agenda_google_arquivo g
        WHERE g.organizacao_id = $1 AND g.data = $2 AND g.agenda = 'food_truck' AND g.ativo
          AND g.fornecedor_id = $3
          AND NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a
                          WHERE a.organizacao_id = g.organizacao_id
                            AND a.evento_id = g.evento_id AND a.estado = 'cancelada')
        LIMIT 1`,
      [organizacaoId, p.data, p.agendadoPor],
    );
    if (compromissoGoogle.rowCount) throw new ErroValidacao('Você já possui uma visita na agenda oficial nesta data.');
    const eventoId = p.criarEvento
      ? await p.criarEvento({ titulo: `${EMOJI_CATEGORIA[p.categoria]} ${nome}`, data: p.data, descricao: `Food Truck · ${CATEGORIA_ROTULO[p.categoria]} · visita das ${textoHorario(parametros)}` })
        .catch((e: unknown) => { console.warn('Visita reservada sem evento na agenda', e instanceof Error ? e.message : e); return null; })
      : null;
    const r = await c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id, estado, hora_inicio, hora_fim)
       VALUES ($1, $2, $3, $4, $5, $6,
               -- Marcada no próprio dia já vale como confirmação: não pode virar falta automática.
               CASE WHEN $2::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'confirmada' ELSE 'agendada' END,
               -- Horário de atendimento escolhido pelo fornecedor na ficha (null: faixa da Parametrização).
               (SELECT hora_inicio FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $5),
               (SELECT hora_fim FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $5))
       RETURNING id`,
      [organizacaoId, p.data, p.categoria, nome, p.agendadoPor, eventoId],
    );
    return r.rows[0].id as string;
  });
}

/** Quantas vagas ainda existem em cada categoria no dia. */
export async function vagasDoDia(pool: pg.Pool, organizacaoId: string, data: string): Promise<Record<CategoriaFoodTruck, number>> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const vagas = (await lerParametros(c, organizacaoId)).vagas;
    const ocupadas = await ocupacaoFoodTruck(c, organizacaoId, data, data);
    return vagasRestantes(vagas, ocupadas[data]);
  });
}

export type MinhaVisita = { id: string; data: string; categoria: CategoriaFoodTruck; estado: 'agendada' | 'confirmada'; eventoId: string | null; horario: { inicio: string; fim: string } | null };

/** Visitas futuras da própria pessoa. Nunca lista visitas de outras pessoas. */
export async function minhasVisitas(pool: pg.Pool, organizacaoId: string, usuarioId: string, hoje: string): Promise<MinhaVisita[]> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT a.id, to_char(a.data, 'YYYY-MM-DD') AS data, a.categoria, a.estado, a.evento_id,
              to_char(coalesce(a.hora_inicio, f.hora_inicio), 'HH24:MI') AS hi, to_char(coalesce(a.hora_fim, f.hora_fim), 'HH24:MI') AS hf
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
        WHERE a.organizacao_id = $1 AND a.agendado_por = $2 AND a.estado IN ('agendada','confirmada') AND a.data >= $3
        ORDER BY a.data`,
      [organizacaoId, usuarioId, hoje],
    ),
  );
  return r.rows.map((l) => ({ id: l.id as string, data: l.data as string, categoria: l.categoria as CategoriaFoodTruck, estado: l.estado as 'agendada' | 'confirmada', eventoId: (l.evento_id as string | null) ?? null, horario: l.hi && l.hf ? { inicio: l.hi as string, fim: l.hf as string } : null }));
}

export type SituacaoDia = 'livre' | 'parcial' | 'lotado' | 'sem_visita';

/**
 * Vagas de cada dia do mês (AAAA-MM), por categoria. Usado no calendário de vagas.
 * Visitas todos os dias. Uma única consulta para o mês inteiro.
 */
export async function vagasDoMes(pool: pg.Pool, organizacaoId: string, ano: number, mes: number): Promise<Record<string, Record<CategoriaFoodTruck, number>>> {
  const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const fim = `${ano}-${String(mes).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
  const { usadas, vagas } = await comOrganizacao(pool, organizacaoId, async (c) => ({
    vagas: (await lerParametros(c, organizacaoId)).vagas,
    usadas: await ocupacaoFoodTruck(c, organizacaoId, inicio, fim),
  }));
  const dias: Record<string, Record<CategoriaFoodTruck, number>> = {};
  for (let d = 1; d <= ultimo; d++) {
    const data = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    dias[data] = vagasRestantes(vagas, usadas[data]);
  }
  return dias;
}

/** Classifica o dia para a cor do calendário. */
export function situacaoDoDia(vagas: Record<CategoriaFoodTruck, number>, p: ParametrosFoodTruck): SituacaoDia {
  const total = vagas.salgado + vagas.doce + vagas.livre;
  if (total <= 0) return 'lotado';
  if (total < capacidadeDiaria(p)) return 'parcial';
  return 'livre';
}

export type AgendaDoDia = {
  data: string; nome: string; categoria: CategoriaFoodTruck; minha: boolean;
  /** agendada ou confirmada. */
  estado: string;
  /** Só para a visita da própria pessoa (permite cancelar); null nas dos outros. */
  id: string | null;
  /** Identificador do fornecedor para exibir sua foto, quando disponível. */
  fornecedorId: string | null;
  temFoto: boolean;
  especialidade: string | null;
};

/** Visitas marcadas no mês: nome do Food Truck e categoria. Não expõe quem marcou. `minha` indica a visita da própria pessoa. */
export async function agendaDoMes(pool: pg.Pool, organizacaoId: string, usuarioId: string, ano: number, mes: number, incluirEspeciais = false): Promise<AgendaDoDia[]> {
  const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const fim = `${ano}-${String(mes).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `WITH reservas AS (
         SELECT a.id, a.data, a.nome, a.categoria, a.estado,
                (a.agendado_por = $4) AS minha, a.agendado_por AS fornecedor_id
           FROM servicos.agendamentos_food_truck a
          WHERE a.organizacao_id = $1 AND a.data BETWEEN $2 AND $3
            AND a.estado IN ('agendada','confirmada')
            AND ($5::boolean OR NOT ${fornecedorEspecialSQL('a.organizacao_id', 'a.agendado_por', 'a.nome')})
       ), arquivo AS (
         SELECT g.data, g.titulo, g.categoria, g.fornecedor_id, g.evento_id,
                row_number() OVER (
                  PARTITION BY g.data, coalesce(g.fornecedor_id::text, g.evento_id)
                  ORDER BY g.evento_id
                ) AS posicao
           FROM servicos.agenda_google_arquivo g
          WHERE g.organizacao_id = $1 AND g.data BETWEEN $2 AND $3
            AND g.agenda = 'food_truck' AND g.ativo
            AND g.categoria IN ('salgado','doce','livre')
            AND ($5::boolean OR NOT ${fornecedorEspecialSQL('g.organizacao_id', 'g.fornecedor_id', 'g.titulo')})
            AND NOT EXISTS (
              SELECT 1 FROM servicos.agendamentos_food_truck a
               WHERE a.organizacao_id = g.organizacao_id AND a.evento_id = g.evento_id
            )
            AND NOT EXISTS (
              SELECT 1 FROM reservas a WHERE g.fornecedor_id IS NOT NULL
                AND a.fornecedor_id = g.fornecedor_id AND a.data = g.data
            )
       )
       SELECT r.id, to_char(r.data,'YYYY-MM-DD') AS data, r.nome, r.categoria, r.estado, r.minha, r.fornecedor_id,
              (u.foto_perfil IS NOT NULL) AS tem_foto, f.especialidade
         FROM reservas r LEFT JOIN identidade.usuarios u ON u.id = r.fornecedor_id
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = $1 AND f.usuario_id = r.fornecedor_id
       UNION ALL
       SELECT NULL::uuid, to_char(data,'YYYY-MM-DD'),
              trim(regexp_replace(titulo,'^[^[:alpha:]]+','','g')), categoria,
              'agenda_google'::text, false, a.fornecedor_id,
              (u.foto_perfil IS NOT NULL) AS tem_foto, f.especialidade
         FROM arquivo a LEFT JOIN identidade.usuarios u ON u.id = a.fornecedor_id
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = $1 AND f.usuario_id = a.fornecedor_id WHERE a.posicao = 1
       ORDER BY data, categoria, nome`,
      [organizacaoId, inicio, fim, usuarioId, incluirEspeciais],
    );
    return r.rows.map((l) => ({
      data: l.data as string, nome: l.nome as string, categoria: l.categoria as CategoriaFoodTruck,
      minha: Boolean(l.minha), estado: l.estado as string, id: l.minha ? l.id as string : null, fornecedorId: l.fornecedor_id as string | null, temFoto: Boolean(l.tem_foto), especialidade: l.especialidade as string | null,
    }));
  });
}

export type VisitaHistorico = { id: string; data: string; categoria: CategoriaFoodTruck; estado: string };

/** Histórico completo da própria pessoa (passadas e futuras, de qualquer estado). Nunca lista visitas de outras pessoas. */
export async function primeiroAgendamentoFornecedor(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<string | null> {
  // Data da visita mais antiga registrada, inclusive cancelada: não é a data de criação da conta.
  const r = await comOrganizacao(pool, organizacaoId, (c) => c.query(
    `SELECT to_char(min(data), 'YYYY-MM-DD') AS data
       FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND agendado_por = $2`,
    [organizacaoId, usuarioId],
  ));
  return r.rows[0]?.data ?? null;
}

export async function historicoVisitas(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<VisitaHistorico[]> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, categoria, estado
         FROM servicos.agendamentos_food_truck
        WHERE organizacao_id = $1 AND agendado_por = $2
        ORDER BY data DESC`,
      [organizacaoId, usuarioId],
    ),
  );
  return r.rows.map((l) => ({ id: l.id as string, data: l.data as string, categoria: l.categoria as CategoriaFoodTruck, estado: l.estado as string }));
}

/** Vagas reservadas temporariamente para convocados da fila (prazo aberto), por categoria, num dia. */
/** Nomes dos food trucks na fila de espera do dia, por categoria (convocados primeiro, depois na ordem da fila). */
export async function filaDoDiaPorCategoria(pool: pg.Pool, organizacaoId: string, data: string): Promise<Record<CategoriaFoodTruck, { nome: string; convocada: boolean }[]>> {
  const r = await comOrganizacao(pool, organizacaoId, (c) => c.query(
    `SELECT f.categoria, coalesce(fi.nome, 'Food truck') AS nome, (f.estado = 'convocada') AS convocada
       FROM servicos.fila_espera_food_truck f
       LEFT JOIN servicos.fichas_food_truck fi ON fi.organizacao_id = f.organizacao_id AND fi.usuario_id = f.usuario_id
      WHERE f.organizacao_id = $1 AND f.data = $2
        AND (f.estado = 'aguardando' OR (f.estado = 'convocada' AND f.prazo_em > now()))
        AND NOT ${fornecedorEspecialSQL('f.organizacao_id', 'f.usuario_id')}
      ORDER BY (f.estado = 'convocada') DESC, f.criado_em, f.id`,
    [organizacaoId, data],
  ));
  const res: Record<CategoriaFoodTruck, { nome: string; convocada: boolean }[]> = { salgado: [], doce: [], livre: [] };
  for (const l of r.rows) res[l.categoria as CategoriaFoodTruck].push({ nome: l.nome as string, convocada: Boolean(l.convocada) });
  return res;
}

export async function reservasDaFilaNoDia(pool: pg.Pool, organizacaoId: string, data: string): Promise<Record<CategoriaFoodTruck, number>> {
  const r = await comOrganizacao(pool, organizacaoId, (c) => c.query(
    `SELECT f.categoria, count(*)::int AS total FROM servicos.fila_espera_food_truck f
      WHERE f.organizacao_id = $1 AND f.data = $2 AND f.estado = 'convocada' AND f.prazo_em > now()
        AND NOT ${fornecedorEspecialSQL('f.organizacao_id', 'f.usuario_id')} GROUP BY f.categoria`,
    [organizacaoId, data],
  ));
  const res: Record<CategoriaFoodTruck, number> = { salgado: 0, doce: 0, livre: 0 };
  for (const l of r.rows) res[l.categoria as CategoriaFoodTruck] = l.total;
  return res;
}
