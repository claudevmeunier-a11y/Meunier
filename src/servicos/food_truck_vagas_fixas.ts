import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { conferirLimitesDaPessoa, type CategoriaFoodTruck } from './food_truck';
import { nomeFornecedorEspecial } from './food_truck_especiais';
import { fimGeracaoFixa, regrasOficiaisAtivas } from './food_truck_janela';
import { lerParametros } from './food_truck_parametros';
import { ocupacaoFoodTruck, vagasRestantes } from './food_truck_ocupacao';

/**
 * Vaga fixa semanal ou quinzenal: o mesmo food truck, no mesmo dia da semana, com horário próprio opcional.
 * A rotina diária cria as visitas das próximas semanas (já confirmadas). Visita cancelada não é recriada.
 */
export type VagaFixa = {
  id: string; usuarioId: string; nome: string; diaSemana: number; categoria: CategoriaFoodTruck;
  horaInicio: string | null; horaFim: string | null; eventoRecorrenteId: string | null; frequenciaSemanas: number; dataReferencia: string | null; confirmacaoEmail: boolean;
};

export const DIAS_SEMANA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const SEMANAS_A_FRENTE = 8;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function listarVagasFixas(pool: pg.Pool, ctx: Contexto): Promise<VagaFixa[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `SELECT v.id, v.usuario_id, coalesce(f.nome, '—') AS nome, v.dia_semana, v.categoria,
              to_char(v.hora_inicio, 'HH24:MI') AS hi, to_char(v.hora_fim, 'HH24:MI') AS hf, v.evento_recorrente_id, v.frequencia_semanas, to_char(v.data_referencia,'YYYY-MM-DD') AS referencia, v.confirmacao_email
         FROM servicos.vagas_fixas_food_truck v
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = v.organizacao_id AND f.usuario_id = v.usuario_id
        WHERE v.ativo ORDER BY v.dia_semana, nome`,
    );
    return r.rows.map((l) => ({
      id: l.id, usuarioId: l.usuario_id, nome: l.nome, diaSemana: Number(l.dia_semana), categoria: l.categoria,
      horaInicio: l.hi ?? null, horaFim: l.hf ?? null, eventoRecorrenteId: l.evento_recorrente_id ?? null, frequenciaSemanas: Number(l.frequencia_semanas ?? 1), dataReferencia: l.referencia ?? null, confirmacaoEmail: Boolean(l.confirmacao_email),
    }));
  });
}

export type DadosVagaFixa = {
  usuarioId: string; diaSemana: number; categoria: CategoriaFoodTruck;
  horaInicio?: string | null; horaFim?: string | null; frequenciaSemanas?: number; dataReferencia?: string | null; confirmacaoEmail?: boolean;
};

export function validarVagaFixa(d: DadosVagaFixa): { hi: string | null; hf: string | null } {
  if (!Number.isInteger(d.diaSemana) || d.diaSemana < 1 || d.diaSemana > 7) throw new ErroValidacao('Escolha o dia da semana');
  if (!['salgado', 'doce', 'livre'].includes(d.categoria)) throw new ErroValidacao('Escolha a vaga (salgado, doce ou livre)');
  const hi = d.horaInicio?.trim() || null;
  const hf = d.horaFim?.trim() || null;
  if ((hi === null) !== (hf === null)) throw new ErroValidacao('Informe o início e o fim do horário, ou deixe os dois em branco');
  if (hi && hf) {
    if (!HORA.test(hi) || !HORA.test(hf)) throw new ErroValidacao('Horário inválido (use HH:MM)');
    if (hf <= hi) throw new ErroValidacao('O fim do horário deve ser depois do início');
  }
  return { hi, hf };
}

export function validarFrequenciaVagaFixa(d: DadosVagaFixa) {
  const frequencia = d.frequenciaSemanas ?? 1;
  const referencia = d.dataReferencia?.trim() || null;
  if (frequencia !== 1 && frequencia !== 2) throw new ErroValidacao('Frequência inválida');
  if (frequencia === 2 && !referencia) throw new ErroValidacao('Informe a primeira data da frequência quinzenal');
  if (referencia) {
    const data = new Date(referencia + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(referencia) || !Number.isFinite(data.getTime()) || data.toISOString().slice(0,10) !== referencia || (data.getUTCDay() || 7) !== d.diaSemana) throw new ErroValidacao('A data de referência deve corresponder ao dia da semana escolhido');
  }
  return { frequencia, referencia };
}

export async function criarVagaFixa(pool: pg.Pool, ctx: Contexto, d: DadosVagaFixa, hoje: string): Promise<string> {
  const { hi, hf } = validarVagaFixa(d);
  const { frequencia, referencia } = validarFrequenciaVagaFixa(d);
  const modalidade = frequencia === 2 ? 'quinzenal' : 'semanal';
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const ficha = await c.query('SELECT nome, modalidade_agendamento FROM servicos.fichas_food_truck WHERE usuario_id = $1 FOR UPDATE', [d.usuarioId]);
    if (!ficha.rowCount) throw new ErroValidacao('Food truck não encontrado');
    if (ficha.rows[0].modalidade_agendamento !== 'avulso' && ficha.rows[0].modalidade_agendamento !== modalidade) throw new ErroValidacao('A frequência deve corresponder à modalidade da ficha do fornecedor.');
    const existe = await c.query(
      'SELECT 1 FROM servicos.vagas_fixas_food_truck WHERE usuario_id = $1 AND dia_semana = $2 AND ativo', [d.usuarioId, d.diaSemana]);
    if (existe.rowCount) throw new ErroValidacao('Este food truck já tem vaga fixa nesse dia');
    const r = await c.query(
      `INSERT INTO servicos.vagas_fixas_food_truck (organizacao_id, usuario_id, dia_semana, categoria, hora_inicio, hora_fim, frequencia_semanas, data_referencia, confirmacao_email)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [ctx.organizacaoId, d.usuarioId, d.diaSemana, d.categoria, hi, hf, frequencia, referencia, d.confirmacaoEmail === true],
    );
    const id = r.rows[0].id as string;
    await c.query('UPDATE servicos.fichas_food_truck SET modalidade_agendamento=$2 WHERE usuario_id=$1', [d.usuarioId, modalidade]);
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_vaga_fixa_criada', alvoTipo: 'vaga_fixa', alvoId: id,
      dados: { fornecedor: d.usuarioId, diaSemana: d.diaSemana, categoria: d.categoria, horaInicio: hi, horaFim: hf, frequencia, referencia, confirmacaoEmail: d.confirmacaoEmail === true },
    });
    await gerarVisitasFixas(c, ctx.organizacaoId, hoje);
    return id;
  });
}

/**
 * Liga ou desliga a confirmação de presença por e-mail da vaga fixa (pedido do fornecedor à administração).
 * As visitas futuras já criadas passam a seguir a nova regra.
 */
export async function definirConfirmacaoEmailVagaFixa(pool: pg.Pool, ctx: Contexto, id: string, ativa: boolean, hoje: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query('UPDATE servicos.vagas_fixas_food_truck SET confirmacao_email = $2 WHERE id = $1 AND ativo RETURNING usuario_id', [id, ativa]);
    if (!r.rowCount) throw new ErroValidacao('Vaga fixa não encontrada');
    await c.query(
      ativa
        ? "UPDATE servicos.agendamentos_food_truck SET estado = 'agendada', lembrete_enviado_em = NULL WHERE vaga_fixa_id = $1 AND data > $2 AND estado = 'confirmada'"
        : "UPDATE servicos.agendamentos_food_truck SET estado = 'confirmada', lembrete_enviado_em = now() WHERE vaga_fixa_id = $1 AND data > $2 AND estado = 'agendada'",
      [id, hoje],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_vaga_fixa_confirmacao_email', alvoTipo: 'vaga_fixa', alvoId: id,
      dados: { fornecedor: r.rows[0].usuario_id, ativa },
    });
  });
}

/** Encerra a vaga fixa. As visitas já criadas continuam; novas deixam de ser geradas. */
export async function encerrarVagaFixa(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query('UPDATE servicos.vagas_fixas_food_truck SET ativo = false WHERE id = $1 AND ativo RETURNING usuario_id, dia_semana', [id]);
    if (!r.rowCount) throw new ErroValidacao('Vaga fixa não encontrada');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_vaga_fixa_encerrada', alvoTipo: 'vaga_fixa', alvoId: id,
      dados: { fornecedor: r.rows[0].usuario_id, diaSemana: r.rows[0].dia_semana },
    });
  });
}

/**
 * Cria as visitas das vagas fixas até o fim do ano civil após a ativação; antes, até oito semanas. Idempotente: não cria se o food truck
 * já tem qualquer visita nessa data (inclusive cancelada, para respeitar o cancelamento).
 * Com evento recorrente do Google, liga cada visita à ocorrência do dia (id_AAAAMMDD), sem publicar outro evento.
 */
export async function gerarVisitasFixas(c: pg.PoolClient, organizacaoId: string, hoje: string): Promise<number> {
  const parametros = await lerParametros(c,organizacaoId);
  const regrasAtivas = regrasOficiaisAtivas(hoje,parametros.regrasOficiaisDesde);
  if (regrasAtivas) await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
  const fim = fimGeracaoFixa(hoje,parametros.regrasOficiaisDesde);
  const candidatos = await c.query(
    `SELECT v.organizacao_id,to_char(d,'YYYY-MM-DD') AS data,v.categoria,f.nome,v.usuario_id,
            CASE WHEN v.evento_recorrente_id IS NULL THEN NULL ELSE v.evento_recorrente_id || '_' || to_char(d,'YYYYMMDD') END AS evento_id,
            v.hora_inicio,v.hora_fim,v.id AS vaga_fixa_id,v.confirmacao_email
       FROM servicos.vagas_fixas_food_truck v
       JOIN servicos.fichas_food_truck f ON f.organizacao_id=v.organizacao_id AND f.usuario_id=v.usuario_id
       CROSS JOIN generate_series($2::date,$3::date,interval '1 day') d
      WHERE v.organizacao_id=$1 AND v.ativo AND extract(isodow FROM d)=v.dia_semana
        AND (v.data_referencia IS NULL OR (d::date>=v.data_referencia AND (d::date-v.data_referencia) % (7*v.frequencia_semanas)=0))
        AND NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a
                         WHERE a.organizacao_id=v.organizacao_id AND a.agendado_por=v.usuario_id AND a.data=d::date)
      ORDER BY d,v.id`, [organizacaoId,hoje,fim]);
  if (!candidatos.rowCount) return 0;
  let total=0;
  for (const v of candidatos.rows) {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${v.data}`]);
    const existente=await c.query(`SELECT 1 FROM servicos.agendamentos_food_truck
      WHERE organizacao_id=$1 AND agendado_por=$2 AND data=$3::date`,[organizacaoId,v.usuario_id,v.data]);
    if (existente.rowCount) continue;
    // Uma ocorrência já publicada no calendário é compromisso legado, não uma nova vaga.
    const legado=await c.query(`SELECT evento_id FROM servicos.agenda_google_arquivo
      WHERE organizacao_id=$1 AND data=$2::date AND ativo AND agenda='food_truck'
        AND fornecedor_id=$3 AND NOT EXISTS (
          SELECT 1 FROM servicos.agendamentos_food_truck a
            WHERE a.organizacao_id=$1 AND a.evento_id=agenda_google_arquivo.evento_id)
      ORDER BY (evento_id=$4) DESC NULLS LAST,evento_id LIMIT 1`,[organizacaoId,v.data,v.usuario_id,v.evento_id]);
    if (!legado.rowCount && !nomeFornecedorEspecial(v.nome)) {
      const ocupadas=(await ocupacaoFoodTruck(c,organizacaoId,v.data,v.data))[v.data];
      if (vagasRestantes(parametros.vagas,ocupadas)[v.categoria as CategoriaFoodTruck] <= 0) continue;
      try { await conferirLimitesDaPessoa(c,organizacaoId,v.usuario_id,v.data,parametros); }
      catch (e) { if (e instanceof ErroValidacao) continue; throw e; }
    }
    const r=await c.query(`INSERT INTO servicos.agendamentos_food_truck
      (organizacao_id,data,categoria,nome,agendado_por,evento_id,estado,estado_em,lembrete_enviado_em,hora_inicio,hora_fim,vaga_fixa_id)
      VALUES ($1,$2,$3,$4,$5,$6,CASE WHEN $10 THEN 'agendada' ELSE 'confirmada' END,now(),CASE WHEN $10 THEN NULL ELSE now() END,$7,$8,$9)`,
      [organizacaoId,v.data,v.categoria,v.nome,v.usuario_id,legado.rows[0]?.evento_id ?? (regrasAtivas ? null : v.evento_id),v.hora_inicio,v.hora_fim,v.vaga_fixa_id,v.confirmacao_email===true]);
    total+=r.rowCount??0;
  }
  return total;
}
