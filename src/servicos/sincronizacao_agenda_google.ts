import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { AGENDA_ASSOCIACAO_ID, lerCredenciais, obterToken, obterCorEventoAgenda } from './agenda_google';
import { lerAgendaParaImportar } from './importacao_agenda_google';

/**
 * Espelha o período futuro do Google, sem apagar o arquivo histórico.
 * Uma leitura incompleta/erro HTTP interrompe tudo ANTES de qualquer gravação.
 * A sincronização não cria reservas, faltas, presença ou notificações.
 * Cancelamentos só são propagados quando o evento foi consultado individualmente no Google.
 */
export async function sincronizarAgendaGoogle(
  pool: pg.Pool, organizacaoId: string, de: string, ate: string,
  buscarEventos: typeof lerAgendaParaImportar = lerAgendaParaImportar,
  verificarCancelamento?: (eventoId: string) => Promise<boolean>,
): Promise<{ lidos: number; desativados: number; atualizados: number }> {
  const possuiArquivo = await comOrganizacao(pool, organizacaoId, async c => {
    const r = await c.query('SELECT 1 FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 AND calendar_id=$2 LIMIT 1',[organizacaoId,AGENDA_ASSOCIACAO_ID]);
    return Boolean(r.rowCount);
  });
  if (!possuiArquivo) return {lidos:0,desativados:0,atualizados:0};
  const fornecedores = await comOrganizacao(pool, organizacaoId, async c => {
    const r = await c.query("SELECT usuario_id AS id,nome,tipo_comida AS categoria FROM servicos.fichas_food_truck WHERE tipo_comida IN ('salgado','doce','livre')");
    return r.rows as { id: string; nome: string; categoria: 'salgado'|'doce'|'livre' }[];
  });
  // Busca completa antes de iniciar a transação: se Google falhar, nenhuma vaga é alterada.
  const eventos = await buscarEventos(de, ate, fornecedores);
  // Não usar ausência na listagem como confirmação de cancelamento: um evento pode ter sido movido.
  const idsLidos = eventos.map(e => e.evento_id);
  const ausentes = await comOrganizacao(pool, organizacaoId, async c => {
    const r = await c.query(`SELECT DISTINCT a.evento_id FROM servicos.agendamentos_food_truck a
      WHERE a.organizacao_id=$1 AND a.data BETWEEN $2::date AND $3::date
        AND a.estado IN ('agendada','confirmada') AND a.evento_id IS NOT NULL
        AND NOT (a.evento_id = ANY($4::text[]))`, [organizacaoId,de,ate,idsLidos]);
    return r.rows.map(x => x.evento_id as string);
  });
  if (ausentes.length > 50) throw new Error('Mais de 50 visitas ausentes da agenda; revisão manual necessária.');
  const cancelados: string[] = [];
  if (ausentes.length && (verificarCancelamento || buscarEventos === lerAgendaParaImportar)) {
    const confirmar = verificarCancelamento ?? await (async () => {
      const token = await obterToken(lerCredenciais());
      return async (eventoId: string) => (await obterCorEventoAgenda({calendarId: AGENDA_ASSOCIACAO_ID,eventoId},{token})) === null;
    })();
    for (const eventoId of ausentes) if (await confirmar(eventoId)) cancelados.push(eventoId);
  }
  return comOrganizacao(pool, organizacaoId, async c => {
    // Proteção contra uma resposta vazia/anormal do Google: não liberar todas as vagas
    // por engano. O gestor pode revisar uma exclusão em massa antes de sincronizar.
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['sync_google:'+organizacaoId]);
    const anteriores=await c.query(
      "SELECT count(*)::int AS n FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 AND calendar_id=$2 AND data BETWEEN $3::date AND $4::date AND ativo",
      [organizacaoId,AGENDA_ASSOCIACAO_ID,de,ate],
    );
    const ativosAntes=Number(anteriores.rows[0].n);
    if(ativosAntes>=5 && eventos.length===0)
      throw new Error('Agenda Google retornou zero eventos em período previamente ocupado; revisão manual necessária.');
    const atualizado = await c.query(`
      INSERT INTO servicos.agenda_google_arquivo
        (organizacao_id,calendar_id,evento_id,data,titulo,inicio_original,fim_original,
         hora_inicio,hora_fim,descricao,local,color_id,origem,recorrencia_id,
         agenda,categoria,fornecedor_id,importado_por,ativo,sincronizado_em)
      SELECT $1,$2,e.evento_id,e.data,e.titulo,e.inicio_original,e.fim_original,
         e.hora_inicio,e.hora_fim,e.descricao,e.local,e.color_id,e.origem,e.recorrencia_id,
         e.agenda,e.categoria,e.fornecedor_id,$3,true,now()
      FROM jsonb_to_recordset($4::jsonb) AS e(
        evento_id text,data date,titulo text,inicio_original text,fim_original text,
        hora_inicio time,hora_fim time,descricao text,local text,color_id text,
        origem text,recorrencia_id text,agenda text,categoria text,fornecedor_id uuid)
      ON CONFLICT (organizacao_id,calendar_id,evento_id) DO UPDATE SET
        data=EXCLUDED.data,titulo=EXCLUDED.titulo,inicio_original=EXCLUDED.inicio_original,
        fim_original=EXCLUDED.fim_original,hora_inicio=EXCLUDED.hora_inicio,
        hora_fim=EXCLUDED.hora_fim,descricao=EXCLUDED.descricao,local=EXCLUDED.local,
        color_id=EXCLUDED.color_id,origem=EXCLUDED.origem,recorrencia_id=EXCLUDED.recorrencia_id,
        agenda=EXCLUDED.agenda,
        categoria=CASE WHEN EXCLUDED.agenda='food_truck'
          AND EXCLUDED.titulo=agenda_google_arquivo.titulo
          AND EXCLUDED.fornecedor_id IS NULL AND agenda_google_arquivo.fornecedor_id IS NOT NULL
          THEN agenda_google_arquivo.categoria ELSE EXCLUDED.categoria END,
        fornecedor_id=CASE WHEN EXCLUDED.agenda='food_truck'
          AND EXCLUDED.titulo=agenda_google_arquivo.titulo
          THEN coalesce(EXCLUDED.fornecedor_id,agenda_google_arquivo.fornecedor_id)
          ELSE EXCLUDED.fornecedor_id END,
        ativo=true,sincronizado_em=now()
      RETURNING evento_id`,
      [organizacaoId,AGENDA_ASSOCIACAO_ID,
       // Registro técnico: o importador inicial já preencheu importado_por.
       await buscarUsuarioImportador(c,organizacaoId),JSON.stringify(eventos)],
    );
    // Uma listagem completa do Google não contém eventos cancelados nem removidos.
    // Desativar somente no intervalo sincronizado; não apagar o histórico.
    const ids=eventos.map(e=>e.evento_id);
    const desativados=await c.query(`
      UPDATE servicos.agenda_google_arquivo SET ativo=false,sincronizado_em=now()
      WHERE organizacao_id=$1 AND calendar_id=$2
        AND data BETWEEN $3::date AND $4::date AND ativo
        AND NOT (evento_id = ANY($5::text[]))`,
      [organizacaoId,AGENDA_ASSOCIACAO_ID,de,ate,ids],
    );
    // A categoria da reserva ativa é a vaga efetivamente atribuída, não necessariamente a cor do Google.
    await c.query(`UPDATE servicos.agenda_google_arquivo g
      SET fornecedor_id=a.agendado_por,categoria=a.categoria
      FROM servicos.agendamentos_food_truck a
      WHERE g.organizacao_id=$1 AND g.calendar_id=$2 AND g.ativo AND g.agenda='food_truck'
        AND g.data BETWEEN $3::date AND $4::date AND a.organizacao_id=g.organizacao_id
        AND a.evento_id=g.evento_id AND a.data=g.data AND a.estado IN ('agendada','confirmada')
        AND (g.fornecedor_id IS DISTINCT FROM a.agendado_por OR g.categoria IS DISTINCT FROM a.categoria)`,
      [organizacaoId,AGENDA_ASSOCIACAO_ID,de,ate]);
    const reservasCanceladas = await c.query(`WITH alterados AS (
      UPDATE servicos.agendamentos_food_truck SET estado='cancelada',estado_em=now()
      WHERE organizacao_id=$1 AND data BETWEEN $2::date AND $3::date
        AND estado IN ('agendada','confirmada') AND evento_id=ANY($4::text[])
      RETURNING id,evento_id,data
    ) INSERT INTO auditoria.eventos(organizacao_id,acao,alvo_tipo,alvo_id,dados)
      SELECT $1,'agenda.reconciliacao.cancelamento_google','agendamento_food_truck',id::text,
        jsonb_build_object('evento_id',evento_id,'data',data,'motivo','cancelado no Google Agenda')
      FROM alterados RETURNING id`,[organizacaoId,de,ate,cancelados]);
    const datasDivergentes = await c.query(`SELECT count(*)::int AS n FROM servicos.agendamentos_food_truck a
      JOIN servicos.agenda_google_arquivo g ON g.organizacao_id=a.organizacao_id AND g.evento_id=a.evento_id
      WHERE a.organizacao_id=$1 AND g.calendar_id=$2 AND g.ativo
        AND a.estado IN ('agendada','confirmada') AND a.data BETWEEN $3::date AND $4::date AND a.data<>g.data`,
      [organizacaoId,AGENDA_ASSOCIACAO_ID,de,ate]);
    await c.query(`INSERT INTO auditoria.eventos(organizacao_id,acao,alvo_tipo,dados)
      VALUES ($1,'agenda_google_sincronizada','agenda_oficial',
        jsonb_build_object('de',$2::text,'ate',$3::text,'lidos',$4::int,'desativados',$5::int,'cancelados',$6::int,'ausentes',$7::int,'datas_divergentes',$8::int))`,
      [organizacaoId,de,ate,eventos.length,desativados.rowCount??0,reservasCanceladas.rowCount??0,ausentes.length,Number(datasDivergentes.rows[0].n)]);
    return { lidos:eventos.length, atualizados:atualizado.rowCount??0, desativados:desativados.rowCount??0 };
  });
}

async function buscarUsuarioImportador(c:pg.PoolClient,organizacaoId:string):Promise<string> {
  const r=await c.query('SELECT importado_por FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 ORDER BY importado_em LIMIT 1',[organizacaoId]);
  if(!r.rowCount) throw new Error('Importe a agenda oficial inicialmente antes de ativar a sincronização automática.');
  return r.rows[0].importado_por as string;
}
