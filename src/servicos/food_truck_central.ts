import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { tipoDocumentoReal } from './servico';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { podeConsultarAgendaOficial, ocultarEspeciaisNaAgenda, podeConsultarAgendaInterna } from '../painel/agenda-acesso';
import { fornecedorEspecialSQL } from './food_truck_especiais';
import type { CategoriaFoodTruck } from './food_truck';
import { ATIVO_SQL } from './food_truck_fornecedores';

/** Dias considerados para faltas pendentes de tratamento (mesma janela de visitasParaFaltaAdmin). */
export const JANELA_FALTAS_DIAS = 14;

export type IndicadoresFoodTruck = {
  fornecedores: number;
  visitasAgendadas: number;
  naFila: number;
  faltasPendentes: number;
};

/** Indicadores da Central de Food Trucks. Somente leitura, com food_truck.gerenciar. */
export async function indicadoresFoodTruck(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<IndicadoresFoodTruck> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT
         (SELECT count(*) FROM servicos.fichas_food_truck f WHERE ${ATIVO_SQL}) AS fornecedores,
         (SELECT count(*) FROM servicos.agendamentos_food_truck
           WHERE estado IN ('agendada','confirmada') AND data >= $1::date) AS visitas,
         (SELECT count(*) FROM servicos.fila_espera_food_truck
           WHERE estado IN ('aguardando','convocada') AND data >= $1::date) AS fila,
         (SELECT count(*) FROM servicos.agendamentos_food_truck
           WHERE estado = 'confirmada' AND data <= $1::date AND data >= ($1::date - $2::int) AND presenca_registrada_em IS NULL
             AND data >= coalesce((SELECT confirmacao_desde FROM servicos.parametros_food_truck), '-infinity'::date)) AS faltas`,
      [hoje, JANELA_FALTAS_DIAS],
    );
    const l = r.rows[0];
    return {
      fornecedores: Number(l.fornecedores),
      visitasAgendadas: Number(l.visitas),
      naFila: Number(l.fila),
      faltasPendentes: Number(l.faltas),
    };
  });
}

export type IndicadoresMensaisFoodTruck = {
  total: number;
  confirmados: number;
  aguardando: number;
  cancelados: number;
  fila: number;
};

/** Totais do mês selecionado, calculados diretamente das reservas e da fila da organização. */
export async function indicadoresMensaisFoodTruck(pool: pg.Pool, ctx: Contexto, ano: number, mes: number): Promise<IndicadoresMensaisFoodTruck> {
  if (!Number.isInteger(ano) || !Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new ErroValidacao('Mês inválido');
  }
  const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT
        (SELECT count(*) FROM servicos.agendamentos_food_truck
          WHERE data >= $1::date AND data < ($1::date + interval '1 month')) AS total,
        (SELECT count(*) FROM servicos.agendamentos_food_truck
          WHERE estado = 'confirmada' AND data >= $1::date AND data < ($1::date + interval '1 month')) AS confirmados,
        (SELECT count(*) FROM servicos.agendamentos_food_truck
          WHERE estado = 'agendada' AND data >= $1::date AND data < ($1::date + interval '1 month')) AS aguardando,
        (SELECT count(*) FROM servicos.agendamentos_food_truck
          WHERE estado IN ('cancelada', 'liberada') AND data >= $1::date AND data < ($1::date + interval '1 month')) AS cancelados,
        (SELECT count(*) FROM servicos.fila_espera_food_truck
          WHERE estado IN ('aguardando', 'convocada') AND data >= $1::date AND data < ($1::date + interval '1 month')) AS fila`,
      [inicio],
    );
    const l = r.rows[0];
    return {
      total: Number(l.total),
      confirmados: Number(l.confirmados),
      aguardando: Number(l.aguardando),
      cancelados: Number(l.cancelados),
      fila: Number(l.fila),
    };
  });
}

export type HistoricoMensalFoodTruck = {
  mes: string;
  total: number;
  confirmados: number;
  aguardando: number;
  cancelados: number;
  faltas: number;
  salgado: number;
  doce: number;
  livre: number;
};

/** Período mensal inclusivo. Sem seleção, são os últimos 12 meses incluindo o atual. */
export function periodoHistoricoFoodTruck(ano: number, mes: number, de?: string, ate?: string): { inicio: string; fim: string } {
  if (!Number.isInteger(ano) || ano < 1901 || ano > 9999 || !Number.isInteger(mes) || mes < 1 || mes > 12) throw new ErroValidacao('Mês inválido');
  const fimPadrao = `${ano}-${String(mes).padStart(2, '0')}`;
  const inicioPadrao = new Date(Date.UTC(ano, mes - 12, 1)).toISOString().slice(0, 7);
  if (de === undefined && ate === undefined) return { inicio: inicioPadrao, fim: fimPadrao };
  const valido = (v: string | undefined): v is string => typeof v === 'string' && /^(?:19\d{2}|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(v);
  if (!valido(de) || !valido(ate)) throw new ErroValidacao('Informe o mês inicial e o mês final.');
  if (de > ate) throw new ErroValidacao('O mês inicial não pode ser posterior ao mês final.');
  const indice = (v: string) => Number(v.slice(0, 4)) * 12 + Number(v.slice(5));
  if (indice(ate) - indice(de) >= 60) throw new ErroValidacao('Selecione um período de até 60 meses.');
  return { inicio: de, fim: ate };
}

/** Histórico mensal com meses vazios e categorias preservadas. */
export async function historicoMensalFoodTruck(pool: pg.Pool, ctx: Contexto, ano: number, mes: number, de?: string, ate?: string): Promise<HistoricoMensalFoodTruck[]> {
  const periodo = periodoHistoricoFoodTruck(ano, mes, de, ate);
  const inicio = `${periodo.inicio}-01`;
  const fim = `${periodo.fim}-01`;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(`
      WITH meses AS (
        SELECT generate_series($1::date, $2::date, interval '1 month')::date AS inicio
      )
      SELECT to_char(m.inicio, 'YYYY-MM') AS mes,
        count(a.id) AS total,
        count(a.id) FILTER (WHERE a.estado = 'confirmada') AS confirmados,
        count(a.id) FILTER (WHERE a.estado = 'agendada') AS aguardando,
        count(a.id) FILTER (WHERE a.estado IN ('cancelada','liberada')) AS cancelados,
        count(a.id) FILTER (WHERE a.estado = 'falta') AS faltas,
        count(a.id) FILTER (WHERE a.categoria = 'salgado') AS salgado,
        count(a.id) FILTER (WHERE a.categoria = 'doce') AS doce,
        count(a.id) FILTER (WHERE a.categoria = 'livre') AS livre
      FROM meses m
      LEFT JOIN servicos.agendamentos_food_truck a
        ON a.data >= m.inicio AND a.data < (m.inicio + interval '1 month')
      GROUP BY m.inicio ORDER BY m.inicio`, [inicio, fim]);
    return r.rows.map((l) => ({
      mes: l.mes as string, total: Number(l.total), confirmados: Number(l.confirmados),
      aguardando: Number(l.aguardando), cancelados: Number(l.cancelados), faltas: Number(l.faltas),
      salgado: Number(l.salgado), doce: Number(l.doce), livre: Number(l.livre),
    }));
  });
}

export type AgendamentoDoDia = {
  id: string;
  nome: string;
  categoria: CategoriaFoodTruck;
  estado: string;
  solicitadoEm: string;
  estadoEm: string | null;
  responsavel: string | null;
  whatsapp: string | null;
  usuarioId: string;
  /** Horário da visita (do agendamento ou, se vazio, da ficha). Null: faixa da Parametrização. */
  horario: { inicio: string; fim: string } | null;
};

export type InscricaoDoDia = {
  id: string;
  nome: string;
  categoria: CategoriaFoodTruck;
  estado: string;
  protocolo: string | null;
  ingressoEm: string;
  prazoEm: string | null;
  posicao: number | null;
  usuarioId: string;
};

export type ProgramacaoDoDia = { agendamentos: AgendamentoDoDia[]; fila: InscricaoDoDia[] };

/** Posição na fila só para quem aguarda (mesma regra de painelFilaAdmin). Agendamentos (todas as situações) e fila ativa de uma data. Somente leitura. */
export async function programacaoDoDia(pool: pg.Pool, ctx: Contexto, data: string): Promise<ProgramacaoDoDia> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const a = await c.query(
      `SELECT a.id, a.nome, a.categoria, a.estado, a.criado_em, a.estado_em, a.agendado_por,
              f.responsavel_nome, f.whatsapp,
              to_char(coalesce(a.hora_inicio, f.hora_inicio), 'HH24:MI') AS hi, to_char(coalesce(a.hora_fim, f.hora_fim), 'HH24:MI') AS hf
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.fichas_food_truck f ON f.usuario_id = a.agendado_por
        WHERE a.data = $1::date
        ORDER BY (a.estado IN ('agendada','confirmada')) DESC, a.categoria, a.criado_em`,
      [data],
    );
    const q = await c.query(
      `SELECT q.id, q.usuario_id, q.categoria, q.estado, q.protocolo, q.criado_em, q.prazo_em, coalesce(f.nome, 'Fornecedor') AS nome,
              CASE WHEN q.estado = 'aguardando'
                THEN row_number() OVER (PARTITION BY q.categoria, q.estado ORDER BY q.criado_em, q.id) END AS posicao
         FROM servicos.fila_espera_food_truck q
         LEFT JOIN servicos.fichas_food_truck f ON f.usuario_id = q.usuario_id
        WHERE q.data = $1::date AND q.estado IN ('aguardando','convocada')
        ORDER BY q.categoria, q.criado_em, q.id`,
      [data],
    );
    return {
      agendamentos: a.rows.map((l) => ({
        id: l.id as string,
        nome: l.nome as string,
        categoria: l.categoria as CategoriaFoodTruck,
        estado: l.estado as string,
        solicitadoEm: (l.criado_em as Date).toISOString(),
        estadoEm: l.estado_em ? (l.estado_em as Date).toISOString() : null,
        responsavel: (l.responsavel_nome as string | null) ?? null,
        whatsapp: (l.whatsapp as string | null) ?? null,
        usuarioId: l.agendado_por as string,
        horario: l.hi && l.hf ? { inicio: l.hi as string, fim: l.hf as string } : null,
      })),
      fila: q.rows.map((l) => ({
        id: l.id as string,
        nome: l.nome as string,
        categoria: l.categoria as CategoriaFoodTruck,
        estado: l.estado as string,
        protocolo: (l.protocolo as string | null) ?? null,
        ingressoEm: (l.criado_em as Date).toISOString(),
        prazoEm: l.prazo_em ? (l.prazo_em as Date).toISOString() : null,
        posicao: l.posicao === null ? null : Number(l.posicao),
        usuarioId: l.usuario_id as string,
      })),
    };
  });
}

/**
 * Quais destes fornecedores têm foto de perfil (uma consulta só, sem trazer as imagens). Exige food_truck.gerenciar.
 * Só considera quem tem ficha de Food Truck nesta organização.
 */
export async function fornecedoresComFoto(pool: pg.Pool, ctx: Contexto, usuarioIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(usuarioIds)];
  if (ids.length === 0) return new Set();
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT f.usuario_id FROM servicos.fichas_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = ANY($2::uuid[]) AND u.foto_perfil IS NOT NULL`,
      [ctx.organizacaoId, ids],
    );
    return new Set(r.rows.map((l) => l.usuario_id as string));
  });
}

/** Foto de perfil (ou logomarca) de um fornecedor de Food Truck desta organização. Exige food_truck.gerenciar. */
export async function fotoFornecedor(pool: pg.Pool, ctx: Contexto, usuarioId: string): Promise<{ tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT u.foto_perfil, u.foto_perfil_tipo FROM servicos.fichas_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.usuario_id = $2 AND u.foto_perfil IS NOT NULL`,
      [ctx.organizacaoId, usuarioId],
    );
    const l = r.rows[0];
    return l ? { tipo: l.foto_perfil_tipo as string, dados: l.foto_perfil as Buffer } : null;
  });
}

const FOTO_MAX = 5 * 1024 * 1024;

/**
 * A administração envia ou remove a foto de perfil (ou logomarca) de um fornecedor, a pedido dele. Exige food_truck.gerenciar.
 * Só JPEG, PNG ou WebP até 5 MB, conferidos pelo conteúdo. Só fornecedores com ficha nesta organização. Auditado.
 */
export async function definirFotoFornecedorAdmin(pool: pg.Pool, ctx: Contexto, usuarioId: string, dados: Buffer | null): Promise<void> {
  let tipo: string | null = null;
  if (dados) {
    if (dados.length === 0) throw new ErroValidacao('Escolha a foto.');
    if (dados.length > FOTO_MAX) throw new ErroValidacao('A foto deve ter até 5 MB.');
    tipo = tipoDocumentoReal(dados);
    if (!tipo || !tipo.startsWith('image/')) throw new ErroValidacao('A foto deve ser JPEG, PNG ou WebP.');
  }
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const ficha = (await c.query('SELECT 1 FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, usuarioId])).rowCount;
    if (!ficha) throw new ErroValidacao('Fornecedor não encontrado.');
    await c.query('UPDATE identidade.usuarios SET foto_perfil = $2, foto_perfil_tipo = $3 WHERE id = $1', [usuarioId, dados, tipo]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: dados ? 'foto_fornecedor_enviada_pela_administracao' : 'foto_fornecedor_removida_pela_administracao', alvoTipo: 'pessoa', alvoId: usuarioId, dados: {} });
  });
}

/** Somente a logomarca vinculada a uma visita visível na agenda da organização. */
export async function fotoVisitaAgenda(pool: pg.Pool, ctx: Contexto, visitaId: string, somenteConfirmada = false): Promise<{ tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    if (somenteConfirmada ? !podeConsultarAgendaOficial(p) : !podeConsultarAgendaInterna(p)) return null;
    const r = await c.query(
      `SELECT u.foto_perfil, u.foto_perfil_tipo
         FROM servicos.agendamentos_food_truck a
         JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
         JOIN identidade.usuarios u ON u.id = f.usuario_id
        WHERE a.organizacao_id = $1 AND a.id = $2 AND a.estado IN ('agendada','confirmada') AND (NOT $3::boolean OR a.estado = 'confirmada')
          AND u.foto_perfil IS NOT NULL AND u.foto_perfil_tipo IN ('image/jpeg','image/png','image/webp')
          ${somenteConfirmada && ocultarEspeciaisNaAgenda(p) ? 'AND NOT '+fornecedorEspecialSQL('a.organizacao_id','a.agendado_por','a.nome') : ''}`,
      [ctx.organizacaoId, visitaId, somenteConfirmada],
    );
    const l = r.rows[0];
    return l ? { tipo: l.foto_perfil_tipo as string, dados: l.foto_perfil as Buffer } : null;
  });
}
