import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { AGENDA_ASSOCIACAO_ID } from './agenda_google';
import { lerAgendaParaImportar } from './importacao_agenda_google';

/**
 * Espelha o período futuro do Google, sem apagar o arquivo histórico.
 * Uma leitura incompleta/erro HTTP interrompe tudo ANTES de qualquer gravação.
 * A sincronização não cria reservas, faltas, presença ou notificações.
 */
export async function sincronizarAgendaGoogle(
  pool: pg.Pool, organizacaoId: string, de: string, ate: string,
  buscarEventos: typeof lerAgendaParaImportar = lerAgendaParaImportar,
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
  return comOrganizacao(pool, organizacaoId, async c => {
    // Proteção contra uma resposta vazia/anormal do Google: não liberar todas as vagas
    // por engano. O gestor pode revisar uma exclusão em massa antes de sincronizar.
    const anteriores=await c.query(
      "SELECT count(*)::int AS n FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 AND calendar_id=$2 AND data BETWEEN $3::date AND $4::date AND ativo",
      [organizacaoId,AGENDA_ASSOCIACAO_ID,de,ate],
    );
    const ativosAntes=Number(anteriores.rows[0].n);
    if(ativosAntes>=5 && eventos.length===0)
      throw new Error('Agenda Google retornou zero eventos em período previamente ocupado; revisão manual necessária.');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['sync_google:'+organizacaoId]);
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
        agenda=EXCLUDED.agenda,categoria=EXCLUDED.categoria,fornecedor_id=EXCLUDED.fornecedor_id,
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
    return { lidos:eventos.length, atualizados:atualizado.rowCount??0, desativados:desativados.rowCount??0 };
  });
}

async function buscarUsuarioImportador(c:pg.PoolClient,organizacaoId:string):Promise<string> {
  const r=await c.query('SELECT importado_por FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 ORDER BY importado_em LIMIT 1',[organizacaoId]);
  if(!r.rowCount) throw new Error('Importe a agenda oficial inicialmente antes de ativar a sincronização automática.');
  return r.rows[0].importado_por as string;
}
