import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { lerParametros } from '../servicos/food_truck_parametros';
import { CALENDARIOS, TIPOS_EVENTO, type Calendario, type TipoEvento } from '../servicos/eventos_associacao';
import { dataValida } from './datas';
import { podeConsultarAgendaOficial, ocultarEspeciaisNaAgenda, podeConsultarAgendaInterna, EVENTO_PUBLICO_SQL } from './agenda-acesso';
import { fornecedorEspecialSQL } from '../servicos/food_truck_especiais';
import { tipoDocumentoReal } from '../servicos/servico';
import { tituloFoodTruck } from '../servicos/publicacao_agenda/food_truck';
import { AGENDA_ASSOCIACAO_ID, listarEventosDetalhados, type EventoGoogleDetalhado } from '../servicos/agenda_google';
import { PALETA_GOOGLE, coresDaOrganizacao, colorIdGoogle } from '../servicos/publicacao_agenda/cores';

const hexDe = (colorId: string | null | undefined) => (colorId ? PALETA_GOOGLE[colorId]?.hex ?? null : null);

/**
 * Agenda completa da administração. Fonte única: servicos.eventos_associacao e as visitas de food truck.
 * Eventos do Restaurante são geridos pelo módulo Restaurante; visitas de food truck, pelo módulo Food Truck.
 * Aqui eles aparecem só para consulta.
 */

export interface ItemAgenda {
  id: string;
  origem: 'evento' | 'food_truck' | 'google';
  data: string;
  horaInicio: string | null;
  horaFim: string | null;
  titulo: string;
  nomeExibicao?: string;
  calendario: Calendario;
  tipo: TipoEvento | null;
  local: string | null;
  responsavel: string | null;
  descricao: string | null;
  /** Cor do evento como no Google Agenda (hex). Null: cor padrão da agenda. */
  cor: string | null;
  /** A conta pode editar e cancelar este item. */
  editavel: boolean;
  /** Imagem autorizada para consulta na agenda. */
  imagemUrl?: string | null;
  podeEditarImagem?: boolean;
  visibilidade?: 'publico' | 'interno';
}

export interface DadosCompromisso {
  titulo: string;
  tipo: string;
  data: string;
  horaInicio?: string;
  horaFim?: string;
  local?: string;
  responsavel?: string;
  descricao?: string;
  calendario?: string;
  imagem?: Buffer;
  removerImagem?: boolean;
  visibilidade?: string;
}

export const LIMITE_IMAGEM_EVENTO = 2 * 1024 * 1024;
function validarImagemEvento(imagem?: Buffer) {
  if (!imagem) return null;
  const tipo = tipoDocumentoReal(imagem);
  if (imagem.length > LIMITE_IMAGEM_EVENTO || !tipo || !['image/jpeg', 'image/png', 'image/webp'].includes(tipo)) throw new ErroValidacao('Anexe uma imagem JPEG, PNG ou WebP de até 2 MB.');
  return tipo;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Valida e normaliza os campos do compromisso. */
export function validarCompromisso(d: DadosCompromisso) {
  const titulo = d.titulo.trim();
  if (!titulo || titulo.length > 200) throw new ErroValidacao('Informe o título (até 200 caracteres).');
  if (!Object.hasOwn(TIPOS_EVENTO, d.tipo)) throw new ErroValidacao('Escolha a categoria do compromisso.');
  const data = dataValida(d.data);
  if (!data) throw new ErroValidacao('Informe uma data válida.');
  const horaInicio = d.horaInicio?.trim() || null;
  const horaFim = d.horaFim?.trim() || null;
  if (horaInicio && !HORA.test(horaInicio)) throw new ErroValidacao('Horário de início inválido.');
  if (horaFim && !HORA.test(horaFim)) throw new ErroValidacao('Horário de término inválido.');
  if (horaFim && !horaInicio) throw new ErroValidacao('Informe o horário de início.');
  if (horaInicio && horaFim && horaFim <= horaInicio) throw new ErroValidacao('O término deve ser depois do início.');
  const local = d.local?.trim() || null;
  const responsavel = d.responsavel?.trim() || null;
  const descricao = d.descricao?.trim() || null;
  if (local && local.length > 200) throw new ErroValidacao('O local pode ter até 200 caracteres.');
  if (responsavel && responsavel.length > 120) throw new ErroValidacao('O responsável pode ter até 120 caracteres.');
  if (descricao && descricao.length > 1000) throw new ErroValidacao('A descrição pode ter até 1.000 caracteres.');
  if (d.visibilidade && !['interno','publico'].includes(d.visibilidade)) throw new ErroValidacao('Visibilidade inválida.');
  const visibilidade = d.visibilidade === 'publico' ? 'publico' : 'interno';
  return { titulo, tipo: d.tipo as TipoEvento, data, horaInicio, horaFim, local, responsavel, descricao, visibilidade };
}

/** Calendários que a conta pode gravar: o Gestor escolhe; a administração grava na agenda da Associação. */
function calendariosGravaveis(p: ReadonlySet<string>): Calendario[] {
  if (!p.has('agenda.criar')) return [];
  if (p.has('agenda.escolher')) return ['associacao', 'food_truck'];
  return p.has('cadastro.gerenciar') ? ['associacao'] : [];
}

export async function listarAgenda(
  pool: pg.Pool, ctx: Contexto, de: string, ate: string, calendario?: string, somentePublicados = false,
): Promise<{ itens: ItemAgenda[]; podeCriar: boolean; calendariosGravaveis: Calendario[] }> {
  if (!dataValida(de) || !dataValida(ate) || ate < de) throw new ErroValidacao('Período inválido.');
  const cal = calendario && Object.hasOwn(CALENDARIOS, calendario) ? (calendario as Calendario) : null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    if (somentePublicados ? !podeConsultarAgendaOficial(p) : !podeConsultarAgendaInterna(p)) throw new ErroAutorizacao('Sem permissão: agenda.ver');
    const gravaveis = somentePublicados ? [] : calendariosGravaveis(p);
    const cores = await coresDaOrganizacao(c);
    // Eventos do Google no período: cor dos publicados pelo sistema e lista dos lançados à mão.
    let google: EventoGoogleDetalhado[] | null = null;
    try {
      if (!somentePublicados) google = await listarEventosDetalhados({ calendarId: AGENDA_ASSOCIACAO_ID, de, ate });
    } catch (erro) {
      console.error('Agenda: não foi possível ler o Google Agenda', erro);
    }
    const corPorEvento = new Map((google ?? []).map((e) => [e.id, e.colorId]));
    const ev = await c.query(
      `SELECT e.id, e.titulo, e.tipo, e.agenda, to_char(e.data, 'YYYY-MM-DD') AS data,
              to_char(${somentePublicados ? 'coalesce(r.hora_inicio,e.hora_inicio)' : 'e.hora_inicio'}, 'HH24:MI') AS hi,
              to_char(${somentePublicados ? 'coalesce(r.hora_fim,e.hora_fim)' : 'e.hora_fim'}, 'HH24:MI') AS hf, e.local, e.responsavel, e.descricao, e.imagem IS NOT NULL AS tem_imagem, coalesce(to_jsonb(e)->>'visibilidade','interno') AS visibilidade, r.estado AS estado_restaurante
         FROM servicos.eventos_associacao e
         LEFT JOIN servicos.eventos_restaurante r ON r.organizacao_id=e.organizacao_id AND r.evento_associacao_id=e.id
        WHERE e.organizacao_id = $1 AND e.cancelado_em IS NULL AND e.data BETWEEN $2 AND $3 AND ($4::text IS NULL OR e.agenda = $4)
         ${somentePublicados ? 'AND '+EVENTO_PUBLICO_SQL : ''}`,
      [ctx.organizacaoId, de, ate, cal],
    );
    const itens: ItemAgenda[] = ev.rows.map((l) => ({
      id: l.id, origem: 'evento', data: l.data, horaInicio: l.hi ?? null, horaFim: l.hf ?? null, titulo: l.titulo,
      calendario: l.agenda, tipo: l.tipo, local: l.local ?? null, responsavel: l.responsavel ?? null, descricao: l.descricao ?? null,
      cor: hexDe(colorIdGoogle(cores[l.agenda === 'restaurante' ? 'restaurante' : 'associacao'])),
      editavel: gravaveis.includes(l.agenda),
      visibilidade: l.estado_restaurante==='publicado' || (l.estado_restaurante==null && l.visibilidade==='publico') ? 'publico' : 'interno',
      imagemUrl: l.tem_imagem ? `/admin/agenda/imagem-evento/${l.id}` : null,
      podeEditarImagem: gravaveis.length > 0,
    }));
    // Eventos do Google já ligados a uma visita de food truck: aparecem só como visita (sem duplicar).
    const eventosDeVisitas = new Set<string>();
    {
      const ft = await c.query(
        `SELECT a.id, a.estado, f.usuario_id AS fornecedor_id, coalesce(f.nome, a.nome) AS nome, a.evento_id, to_char(a.data, 'YYYY-MM-DD') AS data,
                coalesce(f.tipo_comida, a.categoria) AS categoria, to_char(a.hora_inicio, 'HH24:MI') AS hi, to_char(a.hora_fim, 'HH24:MI') AS hf, coalesce(f.descricao, '') AS descricao, f.especialidade, u.foto_perfil IS NOT NULL AS tem_foto
           FROM servicos.agendamentos_food_truck a
           LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
           LEFT JOIN identidade.usuarios u ON u.id = f.usuario_id
          WHERE a.organizacao_id = $1 AND a.estado IN ('agendada','confirmada') AND a.data BETWEEN $2 AND $3 ${somentePublicados ? "AND a.estado = 'confirmada'" : ''} ${somentePublicados && ocultarEspeciaisNaAgenda(p) ? 'AND NOT '+fornecedorEspecialSQL('a.organizacao_id','a.agendado_por','a.nome') : ''}`,
        [ctx.organizacaoId, de, ate],
      );
      for (const l of ft.rows) if (l.evento_id) eventosDeVisitas.add(l.evento_id as string);
      const par = await lerParametros(c, ctx.organizacaoId);
      for (const l of cal && cal !== 'food_truck' ? [] : ft.rows) {
        itens.push({ id: l.id, origem: 'food_truck', data: l.data, horaInicio: l.hi ? `${l.hi}:00` : `${par.horaInicio}:00`, horaFim: l.hf ? `${l.hf}:00` : `${par.horaFim}:00`,
          nomeExibicao: l.nome, titulo: tituloFoodTruck({ nome: l.nome, categoria: l.categoria, descricao: l.descricao, especialidade: l.especialidade ?? null }), calendario: 'food_truck', tipo: null, local: null, responsavel: null, descricao: null,
          imagemUrl: l.tem_foto ? `/admin/agenda/foto/${l.id}` : null,
          cor: l.evento_id && corPorEvento.has(l.evento_id) ? hexDe(corPorEvento.get(l.evento_id)) : null, editavel: false, visibilidade: l.estado==='confirmada'?'publico':'interno' });
      }
    }
    // Histórico importado: consulta apenas nos perfis administrativos autorizados.
    // O arquivo não cria reservas nem expõe compromissos a outros perfis.
    const eventosDoArquivo = new Set<string>();
    if (!somentePublicados && (p.has('sistema.configurar') || p.has('cadastro.gerenciar'))) {
      // Permite publicar a aplicação sem interromper a agenda durante a instalação da migração.
      const instalada = (await c.query("SELECT to_regclass('servicos.agenda_google_arquivo') IS NOT NULL AS ok")).rows[0]?.ok;
      if (instalada) {
        const arq = await c.query(
           `SELECT g.evento_id, g.titulo, g.agenda, to_char(g.data,'YYYY-MM-DD') AS data, to_char(g.hora_inicio,'HH24:MI') AS hi,
                  to_char(g.hora_fim,'HH24:MI') AS hf, g.local, g.descricao, g.color_id, f.nome AS fornecedor_nome, u.foto_perfil IS NOT NULL AS tem_foto
             FROM servicos.agenda_google_arquivo g
             LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id=g.organizacao_id AND f.usuario_id=g.fornecedor_id
             LEFT JOIN identidade.usuarios u ON u.id=f.usuario_id
            WHERE g.organizacao_id=$1 AND g.calendar_id=$2 AND g.data BETWEEN $3 AND $4
              AND g.origem IS DISTINCT FROM 'meunier'`,
          [ctx.organizacaoId, AGENDA_ASSOCIACAO_ID, de, ate],
        );
        for (const e of arq.rows) {
          eventosDoArquivo.add(e.evento_id);
          if (eventosDeVisitas.has(e.evento_id) || eventosDeVisitas.has(e.evento_id.replace(/T\\d{6}Z$/, ''))) continue;
          // Não duplica o compromisso se a mesma ocorrência já foi publicada pelo sistema.
          const calendario = e.agenda === 'revisar' ? 'associacao' : e.agenda as Calendario;
          if (cal && calendario !== cal) continue;
          const atual = (google ?? []).find(g => g.id === e.evento_id);
          itens.push({id: `g_${e.evento_id}`, origem:'google', data:atual?.data ?? e.data, horaInicio:atual ? atual.horaInicio : e.hi, horaFim:atual ? atual.horaFim : e.hf, titulo:atual?.titulo ?? e.titulo,
            calendario,nomeExibicao:calendario === 'food_truck' ? e.fornecedor_nome ?? undefined : undefined,imagemUrl:calendario === 'food_truck' && e.tem_foto ? `/admin/agenda/foto-arquivo?evento=${encodeURIComponent(e.evento_id)}` : null,tipo:null,local:atual ? atual.local : e.local,responsavel:null,descricao:atual ? atual.descricao : e.descricao,cor:hexDe(atual ? atual.colorId : e.color_id),editavel:false});
        }
      }
    }
    if (!cal || cal === 'associacao') {
      // Eventos lançados direto no Google Agenda (os publicados pelo sistema já vêm do banco).
      {
        for (const e of google ?? []) {
          if (e.origem === 'meunier' || e.data < de || e.data > ate || eventosDoArquivo.has(e.id)) continue;
          if (eventosDeVisitas.has(e.id) || eventosDeVisitas.has(e.id.replace(/T\d{6}Z$/, ''))) continue;
          itens.push({ id: `g_${e.id}`, origem: 'google', data: e.data, horaInicio: e.horaInicio, horaFim: e.horaFim, titulo: e.titulo,
            calendario: 'associacao', tipo: null, local: e.local, responsavel: null, descricao: e.descricao, cor: hexDe(e.colorId), editavel: false });
        }
      }
    }
    itens.sort((a, b) => a.data.localeCompare(b.data) || (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '') || a.titulo.localeCompare(b.titulo));
    return { itens, podeCriar: gravaveis.length > 0, calendariosGravaveis: gravaveis };
  });
}

export async function criarCompromisso(pool: pg.Pool, ctx: Contexto, d: DadosCompromisso): Promise<string> {
  const v = validarCompromisso(d);
  const tipoImagem = validarImagemEvento(d.imagem);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.criar');
    const gravaveis = calendariosGravaveis(await permissoesEfetivas(c, ctx));
    const calendario = (d.calendario || gravaveis[0]) as Calendario;
    if (!gravaveis.includes(calendario)) throw new ErroAutorizacao('Sem permissão para gravar nesta agenda.');
    const r = await c.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, descricao, criado_por, agenda, hora_inicio, hora_fim, local, responsavel, imagem, imagem_tipo, visibilidade)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
      [ctx.organizacaoId, v.titulo, v.tipo, v.data, v.descricao, ctx.usuarioId, calendario, v.horaInicio, v.horaFim, v.local, v.responsavel, d.imagem ?? null, tipoImagem, v.visibilidade],
    );
    const id = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_associacao_criado', alvoTipo: 'evento', alvoId: id, dados: { tipo: v.tipo, data: v.data } });
    return id;
  });
}

/** Carrega o evento para alteração, travando a linha (evita duas pessoas alterarem ao mesmo tempo). */
async function eventoEditavel(c: pg.PoolClient, ctx: Contexto, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ErroValidacao('Compromisso não encontrado.');
  await exigir(c, ctx, 'agenda.criar');
  const gravaveis = calendariosGravaveis(await permissoesEfetivas(c, ctx));
  const r = await c.query(
    `SELECT agenda, to_char(data, 'YYYY-MM-DD') AS data, titulo, cancelado_em FROM servicos.eventos_associacao
      WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
    [ctx.organizacaoId, id],
  );
  const e = r.rows[0];
  if (!e || e.cancelado_em) throw new ErroValidacao('Compromisso não encontrado ou já cancelado.');
  if (!gravaveis.includes(e.agenda)) throw new ErroAutorizacao('Este compromisso é gerido por outro módulo.');
  return e as { agenda: Calendario; data: string; titulo: string };
}

/** Edita ou reagenda. Auditoria guarda a data anterior e a nova. */
export async function editarCompromisso(pool: pg.Pool, ctx: Contexto, id: string, d: DadosCompromisso): Promise<void> {
  const v = validarCompromisso(d);
  const tipoImagem = validarImagemEvento(d.imagem);
  if (d.imagem && d.removerImagem) throw new ErroValidacao('Escolha substituir ou remover a imagem.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const antes = await eventoEditavel(c, ctx, id);
    await c.query(
      `UPDATE servicos.eventos_associacao SET titulo = $3, tipo = $4, data = $5, descricao = $6, hora_inicio = $7, hora_fim = $8,
              local = $9, responsavel = $10, atualizado_em = now(), atualizado_por = $11,
              imagem = CASE WHEN $12 THEN NULL WHEN $13::bytea IS NOT NULL THEN $13 ELSE imagem END,
              imagem_tipo = CASE WHEN $12 THEN NULL WHEN $13::bytea IS NOT NULL THEN $14 ELSE imagem_tipo END,
              visibilidade = COALESCE($15,visibilidade)
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, v.titulo, v.tipo, v.data, v.descricao, v.horaInicio, v.horaFim, v.local, v.responsavel, ctx.usuarioId, Boolean(d.removerImagem), d.imagem ?? null, tipoImagem, d.visibilidade ? v.visibilidade : null],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_associacao_alterado', alvoTipo: 'evento', alvoId: id, dados: { dataAnterior: antes.data, dataNova: v.data } });
  });
}

export async function cancelarCompromisso(pool: pg.Pool, ctx: Contexto, id: string, motivo: string): Promise<void> {
  const m = motivo.trim();
  if (m.length < 3 || m.length > 500) throw new ErroValidacao('Informe o motivo do cancelamento (3 a 500 caracteres).');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await eventoEditavel(c, ctx, id);
    await c.query(
      `UPDATE servicos.eventos_associacao SET cancelado_em = now(), cancelado_por = $3, motivo_cancelamento = $4
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, ctx.usuarioId, m],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_associacao_cancelado', alvoTipo: 'evento', alvoId: id });
  });
}

/** Imagem de evento local, somente para contas autorizadas a ver sua agenda. */
export async function imagemEventoAgenda(pool: pg.Pool, ctx: Contexto, id: string, somentePublicados = false): Promise<{ tipo: string; dados: Buffer } | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    if (somentePublicados ? !podeConsultarAgendaOficial(p) : !podeConsultarAgendaInterna(p)) throw new ErroAutorizacao('Sem permissão: agenda.ver');
    const r = await c.query(`SELECT e.imagem, e.imagem_tipo FROM servicos.eventos_associacao e LEFT JOIN servicos.eventos_restaurante r ON r.organizacao_id=e.organizacao_id AND r.evento_associacao_id=e.id
      WHERE e.organizacao_id=$1 AND e.id=$2 AND e.cancelado_em IS NULL AND e.imagem IS NOT NULL
      ${somentePublicados ? 'AND '+EVENTO_PUBLICO_SQL : ''}`, [ctx.organizacaoId, id]);
    const l = r.rows[0]; return l ? { tipo: l.imagem_tipo, dados: l.imagem } : null;
  });
}

/** A administração pode cadastrar a imagem de um evento do restaurante sem modificar seus dados. */
export async function alterarImagemEventoAgenda(pool: pg.Pool, ctx: Contexto, id: string, imagem?: Buffer, remover = false): Promise<void> {
  if (!imagem && !remover) throw new ErroValidacao('Escolha uma imagem.');
  if (imagem && remover) throw new ErroValidacao('Escolha substituir ou remover a imagem.');
  const tipo = validarImagemEvento(imagem);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ErroValidacao('Evento não encontrado.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.criar');
    if (!calendariosGravaveis(await permissoesEfetivas(c, ctx)).length) throw new ErroAutorizacao('Sem permissão para editar a imagem.');
    const r = await c.query(`UPDATE servicos.eventos_associacao SET imagem=$3, imagem_tipo=$4, atualizado_em=now(), atualizado_por=$5 WHERE organizacao_id=$1 AND id=$2 AND cancelado_em IS NULL`, [ctx.organizacaoId, id, imagem ?? null, tipo, ctx.usuarioId]);
    if (!r.rowCount) throw new ErroValidacao('Evento não encontrado.');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_imagem_alterada', alvoTipo: 'evento', alvoId: id, dados: { removida: remover } });
  });
}

/** Foto vinculada a um registro importado do Google, com as mesmas permissões do arquivo. */
export async function fotoArquivoAgenda(pool: pg.Pool, ctx: Contexto, id: string): Promise<{ tipo: string; dados: Buffer } | null> {
  if (!id || id.length > 512) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'agenda.ver');
    const p = await permissoesEfetivas(c, ctx);
    if (!p.has('sistema.configurar') && !p.has('cadastro.gerenciar')) return null;
    const r = await c.query(`SELECT u.foto_perfil, u.foto_perfil_tipo FROM servicos.agenda_google_arquivo g
      JOIN servicos.fichas_food_truck f ON f.organizacao_id=g.organizacao_id AND f.usuario_id=g.fornecedor_id
      JOIN identidade.usuarios u ON u.id=f.usuario_id
      WHERE g.organizacao_id=$1 AND g.calendar_id=$2 AND g.evento_id=$3 AND g.agenda='food_truck' AND u.foto_perfil IS NOT NULL`, [ctx.organizacaoId, AGENDA_ASSOCIACAO_ID, id]);
    const l = r.rows[0]; return l ? { tipo: l.foto_perfil_tipo, dados: l.foto_perfil } : null;
  });
}
