import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { hojeEmSaoPaulo } from '../cadastro/aniversarios';

export const HORA_INICIAL = 8;
export const HORA_FINAL = 21; // último horário que pode ser reservado (21h–22h)
export const DIAS_DE_ANTECEDENCIA = 60;

export type Espaco = { id: string; nome: string };
export type SituacaoDia = 'disponivel' | 'com_reservas' | 'aguardando' | 'indisponivel' | 'passado';
export type DiaCalendario = { data: string; situacao: SituacaoDia };
export type ReservaDoDia = { hora: number; estado: string; minha: boolean; solicitante?: string };

function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function validarData(data: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) throw new ErroValidacao('Data inválida');
}

export async function listarEspacos(pool: pg.Pool, ctx: Contexto): Promise<Espaco[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.ver');
    const r = await c.query('SELECT id, nome FROM reservas.espacos WHERE ativo ORDER BY nome');
    return r.rows as Espaco[];
  });
}

export async function criarEspaco(pool: pg.Pool, ctx: Contexto, nome: string): Promise<string> {
  const limpo = nome.trim();
  if (!limpo || limpo.length > 80) throw new ErroValidacao('Informe o nome do espaço (até 80 caracteres)');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.gerenciar');
    const r = await c.query('INSERT INTO reservas.espacos (organizacao_id, nome) VALUES ($1, $2) ON CONFLICT (organizacao_id, nome) DO NOTHING RETURNING id', [ctx.organizacaoId, limpo]);
    if (!r.rows[0]) throw new ErroValidacao('Já existe um espaço com este nome');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'espaco_criado', alvoTipo: 'espaco', alvoId: r.rows[0].id, dados: {} });
    return r.rows[0].id as string;
  });
}

/** Situação de cada dia do mês para o calendário do espaço. Não traz nomes. */
export async function calendarioDoMes(pool: pg.Pool, ctx: Contexto, espacoId: string, mes: string): Promise<DiaCalendario[]> {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new ErroValidacao('Mês inválido');
  const hoje = hojeEmSaoPaulo();
  const inicio = `${mes}-01`;
  const dias: string[] = [];
  for (let i = 0; i < 31; i++) {
    const d = somarDias(inicio, i);
    if (d.slice(0, 7) !== mes) break;
    dias.push(d);
  }
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.ver');
    const r = await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, estado, count(*)::int AS total
         FROM reservas.reservas
        WHERE espaco_id = $1 AND data >= $2 AND data < $2::date + 31 AND estado IN ('pendente','aprovada')
        GROUP BY data, estado`,
      [espacoId, inicio],
    );
    const por = new Map<string, { aprovadas: number; pendentes: number }>();
    for (const x of r.rows as { data: string; estado: string; total: number }[]) {
      const atual = por.get(x.data) ?? { aprovadas: 0, pendentes: 0 };
      if (x.estado === 'aprovada') atual.aprovadas += x.total;
      else atual.pendentes += x.total;
      por.set(x.data, atual);
    }
    const total = HORA_FINAL - HORA_INICIAL + 1;
    return dias.map((data) => {
      if (data < hoje) return { data, situacao: 'passado' as const };
      const q = por.get(data) ?? { aprovadas: 0, pendentes: 0 };
      if (q.aprovadas + q.pendentes >= total) return { data, situacao: 'indisponivel' as const };
      if (q.aprovadas > 0) return { data, situacao: 'com_reservas' as const };
      if (q.pendentes > 0) return { data, situacao: 'aguardando' as const };
      return { data, situacao: 'disponivel' as const };
    });
  });
}

/** Horários de um dia. Para o morador, só mostra "ocupado" (sem nome). A administração vê quem pediu. */
export async function horariosDoDia(pool: pg.Pool, ctx: Contexto, espacoId: string, data: string): Promise<ReservaDoDia[]> {
  validarData(data);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.ver');
    const r = await c.query(
      `SELECT r.hora, r.estado, r.usuario_id, u.nome AS solicitante
         FROM reservas.reservas r JOIN identidade.usuarios u ON u.id = r.usuario_id
        WHERE r.espaco_id = $1 AND r.data = $2 AND r.estado IN ('pendente','aprovada')`,
      [espacoId, data],
    );
    const gerencia = (await permissoesEfetivas(c, ctx)).has('reservas.gerenciar');
    const ocupados = new Map<number, { estado: string; minha: boolean; solicitante?: string }>();
    for (const x of r.rows as { hora: number; estado: string; usuario_id: string; solicitante: string }[]) {
      ocupados.set(x.hora, { estado: x.estado, minha: x.usuario_id === ctx.usuarioId, solicitante: gerencia ? x.solicitante : undefined });
    }
    const lista: ReservaDoDia[] = [];
    for (let h = HORA_INICIAL; h <= HORA_FINAL; h++) {
      const o = ocupados.get(h);
      lista.push(o ? { hora: h, ...o } : { hora: h, estado: 'livre', minha: false });
    }
    return lista;
  });
}

/** Pede um horário. Fica pendente até a administração aprovar. Um pedido por morador por dia. */
export async function solicitarReserva(pool: pg.Pool, ctx: Contexto, espacoId: string, data: string, hora: number): Promise<string> {
  validarData(data);
  if (!Number.isInteger(hora) || hora < HORA_INICIAL || hora > HORA_FINAL) throw new ErroValidacao('Horário inválido');
  const hoje = hojeEmSaoPaulo();
  if (data < hoje) throw new ErroValidacao('Não é possível reservar uma data que já passou');
  if (data > somarDias(hoje, DIAS_DE_ANTECEDENCIA)) throw new ErroValidacao(`Reservas podem ser pedidas com até ${DIAS_DE_ANTECEDENCIA} dias de antecedência`);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.solicitar');
    const espaco = await c.query('SELECT 1 FROM reservas.espacos WHERE id = $1 AND ativo', [espacoId]);
    if (!espaco.rows[0]) throw new ErroValidacao('Espaço não encontrado');
    const mesmoDia = await c.query(
      `SELECT 1 FROM reservas.reservas WHERE usuario_id = $1 AND data = $2 AND estado IN ('pendente','aprovada')`,
      [ctx.usuarioId, data],
    );
    if (mesmoDia.rows[0]) throw new ErroValidacao('Você já tem uma reserva neste dia. Só é permitida uma por dia.');
    try {
      const r = await c.query(
        `INSERT INTO reservas.reservas (organizacao_id, espaco_id, usuario_id, data, hora, estado)
         VALUES ($1, $2, $3, $4, $5, 'pendente') RETURNING id`,
        [ctx.organizacaoId, espacoId, ctx.usuarioId, data, hora],
      );
      const id = r.rows[0].id as string;
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'reserva_solicitada', alvoTipo: 'reserva', alvoId: id, dados: { data, hora } });
      return id;
    } catch (erro) {
      if ((erro as { code?: string }).code === '23505') throw new ErroValidacao('Este horário já foi pedido ou reservado.');
      throw erro;
    }
  });
}

/** Cancela a própria reserva, se ainda não passou. */
export async function cancelarReserva(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.solicitar');
    const r = await c.query(
      `UPDATE reservas.reservas SET estado = 'cancelada'
        WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND estado IN ('pendente','aprovada') AND data >= $4::date
        RETURNING id`,
      [ctx.organizacaoId, id, ctx.usuarioId, hojeEmSaoPaulo()],
    );
    if (!r.rows[0]) throw new ErroValidacao('Reserva não encontrada ou já passou');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'reserva_cancelada', alvoTipo: 'reserva', alvoId: id, dados: {} });
  });
}

/** Minhas reservas ativas e futuras. */
export async function minhasReservas(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.solicitar');
    const r = await c.query(
      `SELECT r.id, e.nome AS espaco, to_char(r.data, 'YYYY-MM-DD') AS data, r.hora, r.estado
         FROM reservas.reservas r JOIN reservas.espacos e ON e.organizacao_id = r.organizacao_id AND e.id = r.espaco_id
        WHERE r.usuario_id = $1 AND r.estado IN ('pendente','aprovada') AND r.data >= $2::date
        ORDER BY r.data, r.hora`,
      [ctx.usuarioId, hojeEmSaoPaulo()],
    );
    return r.rows as { id: string; espaco: string; data: string; hora: number; estado: string }[];
  });
}

/** Pedidos aguardando decisão. Exige reservas.gerenciar. */
export async function pedidosPendentes(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.gerenciar');
    const r = await c.query(
      `SELECT r.id, e.nome AS espaco, to_char(r.data, 'YYYY-MM-DD') AS data, r.hora, u.nome AS solicitante
         FROM reservas.reservas r
         JOIN reservas.espacos e ON e.organizacao_id = r.organizacao_id AND e.id = r.espaco_id
         JOIN identidade.usuarios u ON u.id = r.usuario_id
        WHERE r.estado = 'pendente' AND r.data >= $1::date
        ORDER BY r.data, r.hora`,
      [hojeEmSaoPaulo()],
    );
    return r.rows as { id: string; espaco: string; data: string; hora: number; solicitante: string }[];
  });
}

/** Aprova ou recusa um pedido. Exige reservas.gerenciar. */
export async function decidirReserva(pool: pg.Pool, ctx: Contexto, id: string, aprovar: boolean): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.gerenciar');
    const novo = aprovar ? 'aprovada' : 'recusada';
    const r = await c.query(
      `UPDATE reservas.reservas SET estado = $3, decidido_por = $4, decidido_em = now()
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'pendente'
        RETURNING id`,
      [ctx.organizacaoId, id, novo, ctx.usuarioId],
    );
    if (!r.rows[0]) throw new ErroValidacao('Pedido não encontrado ou já decidido');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: aprovar ? 'reserva_aprovada' : 'reserva_recusada', alvoTipo: 'reserva', alvoId: id, dados: {} });
  });
}
