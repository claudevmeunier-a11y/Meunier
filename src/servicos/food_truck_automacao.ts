import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import type { CategoriaFoodTruck } from './food_truck';

export type Aviso = { para: string; assunto: string; texto: string };
export type Envio = (aviso: Aviso) => Promise<void>;

/** Regras de horário, em Brasília (UTC-3, sem horário de verão). */
export const HORA_LEMBRETE = 10;
export const HORA_LIMITE_CONFIRMACAO = 16;
export const MINUTOS_PRAZO_CONVOCACAO = 60;

/** Data (YYYY-MM-DD) e hora decimal, em Brasília. */
export function horaLocal(agora: Date): { data: string; hora: number } {
  const local = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  return { data: local.toISOString().slice(0, 10), hora: local.getUTCHours() + local.getUTCMinutes() / 60 };
}

const linkPortal = () => `${process.env.MEUNIER_URL_PUBLICA ?? ''}/portal/food-truck`;

/** Pessoa entra na fila de espera de uma data e categoria. */
export async function entrarNaFila(pool: pg.Pool, organizacaoId: string, p: { usuarioId: string; data: string; categoria: CategoriaFoodTruck }): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) throw new ErroValidacao('Data inválida');
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [organizacaoId, p.data, p.categoria, p.usuarioId],
    );
    return r.rows[0].id as string;
  });
}

/** Chama a próxima pessoa da fila de uma data e categoria, com 1 hora para confirmar. */
async function convocarProximo(c: pg.PoolClient, organizacaoId: string, data: string, categoria: string, agora: Date, envios: Aviso[]): Promise<void> {
  const r = await c.query(
    `SELECT f.id, u.email FROM servicos.fila_espera_food_truck f JOIN identidade.usuarios u ON u.id = f.usuario_id
      WHERE f.organizacao_id = $1 AND f.data = $2 AND f.categoria = $3 AND f.estado = 'aguardando'
      ORDER BY f.criado_em LIMIT 1 FOR UPDATE OF f`,
    [organizacaoId, data, categoria],
  );
  const proximo = r.rows[0];
  if (!proximo) return;
  const prazo = new Date(agora.getTime() + MINUTOS_PRAZO_CONVOCACAO * 60 * 1000);
  await c.query(
    `UPDATE servicos.fila_espera_food_truck SET estado = 'convocada', convocada_em = $3, prazo_em = $4 WHERE organizacao_id = $1 AND id = $2`,
    [organizacaoId, proximo.id, agora, prazo],
  );
  envios.push({
    para: proximo.email,
    assunto: `Vaga aberta em ${data}`,
    texto: `Abriu uma vaga para o seu Food Truck em ${data}. Você tem 1 hora para confirmar no portal: ${linkPortal()}`,
  });
}

/**
 * Roda as regras de prazo de uma organização. Chamado de hora em hora (ou a cada 15 min).
 * - A partir das 10h, lembra o Food Truck da visita do dia (uma vez).
 * - Às 16h, visita do dia sem confirmação é liberada e a fila é chamada.
 * - Convocação sem resposta no prazo passa para a próxima pessoa.
 */
export async function processarPrazos(
  pool: pg.Pool,
  organizacaoId: string,
  agora: Date,
  enviar: Envio,
): Promise<{ lembretes: number; liberadas: number; expiradas: number }> {
  const { data, hora } = horaLocal(agora);
  const envios: Aviso[] = [];
  const contagem = { lembretes: 0, liberadas: 0, expiradas: 0 };

  await comOrganizacao(pool, organizacaoId, async (c) => {
    if (hora >= HORA_LEMBRETE) {
      const r = await c.query(
        `UPDATE servicos.agendamentos_food_truck a SET lembrete_enviado_em = $3
          WHERE a.organizacao_id = $1 AND a.data = $2 AND a.estado = 'agendada' AND a.lembrete_enviado_em IS NULL
          RETURNING a.id, a.nome, (SELECT email FROM identidade.usuarios u WHERE u.id = a.agendado_por) AS email`,
        [organizacaoId, data, agora],
      );
      for (const l of r.rows) {
        contagem.lembretes++;
        envios.push({
          para: l.email,
          assunto: 'Confirme sua visita de hoje',
          texto: `Hoje há visita do seu Food Truck (${l.nome}), das 18h às 22h. Confirme sua presença no portal até as 16h, ou a vaga será liberada: ${linkPortal()}`,
        });
      }
    }

    if (hora >= HORA_LIMITE_CONFIRMACAO) {
      const r = await c.query(
        `UPDATE servicos.agendamentos_food_truck SET estado = 'liberada', estado_em = $3
          WHERE organizacao_id = $1 AND data = $2 AND estado = 'agendada'
          RETURNING categoria`,
        [organizacaoId, data, agora],
      );
      for (const l of r.rows) {
        contagem.liberadas++;
        await convocarProximo(c, organizacaoId, data, l.categoria, agora, envios);
      }
    }

    const vencidas = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'expirada'
        WHERE organizacao_id = $1 AND estado = 'convocada' AND prazo_em <= $2
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, agora],
    );
    for (const v of vencidas.rows) {
      contagem.expiradas++;
      await convocarProximo(c, organizacaoId, v.data, v.categoria, agora, envios);
    }
  });

  for (const aviso of envios) await enviar(aviso);
  return contagem;
}

/** A pessoa confirma a visita (até as 16h). */
export async function confirmarVisita(pool: pg.Pool, organizacaoId: string, agendamentoId: string, usuarioId: string, agora: Date): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'confirmada', estado_em = $4
        WHERE organizacao_id = $1 AND id = $2 AND agendado_por = $3 AND estado = 'agendada'`,
      [organizacaoId, agendamentoId, usuarioId, agora],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta visita não pode mais ser confirmada');
  });
}

/** A pessoa cancela a própria visita. A vaga é liberada e a fila é chamada. */
export async function cancelarVisita(pool: pg.Pool, organizacaoId: string, agendamentoId: string, usuarioId: string, agora: Date, enviar: Envio): Promise<void> {
  const envios: Aviso[] = [];
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada', estado_em = $4
        WHERE organizacao_id = $1 AND id = $2 AND agendado_por = $3 AND estado IN ('agendada','confirmada')
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, agendamentoId, usuarioId, agora],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta visita não pode ser cancelada');
    const l = r.rows[0];
    await convocarProximo(c, organizacaoId, l.data, l.categoria, agora, envios);
  });
  for (const aviso of envios) await enviar(aviso);
}

/** A pessoa convocada aceita a vaga. A visita é criada pelo fluxo normal (com limite e agenda). */
export async function aceitarConvocacao(pool: pg.Pool, organizacaoId: string, filaId: string, usuarioId: string, agora: Date): Promise<{ data: string; categoria: CategoriaFoodTruck }> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'aceita'
        WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND estado = 'convocada' AND prazo_em > $4
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, filaId, usuarioId, agora],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta convocação não está mais disponível');
    return { data: r.rows[0].data, categoria: r.rows[0].categoria };
  });
}
