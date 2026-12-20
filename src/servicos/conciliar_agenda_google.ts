import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { AGENDA_ASSOCIACAO_ID } from './agenda_google';
import { lerAgendaParaImportar, validarPeriodoImportacao } from './importacao_agenda_google';
import { lerParametros } from './food_truck_parametros';
import { categoriaValida, type CategoriaFoodTruck } from './food_truck';
import { ocupacaoFoodTruck } from './food_truck_ocupacao';

type Fornecedor = { id: string; nome: string; categoria: CategoriaFoodTruck };
type Evento = { evento_id:string; data:string; titulo:string; hora_inicio:string|null; hora_fim:string|null; categoria:CategoriaFoodTruck|null; fornecedor_id:string|null; origem:string|null };
type Escolha = { eventoId:string; fornecedorId:string; categoria:string };
const hojeLocal = () => new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function previaConciliacao(pool:pg.Pool,ctx:Contexto,de:string,ate:string){
  validarPeriodoImportacao(de,ate);
  const hoje=hojeLocal();
  return comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    const f=await c.query("SELECT usuario_id AS id,nome,tipo_comida AS categoria FROM servicos.fichas_food_truck WHERE tipo_comida IN ('salgado','doce','livre') ORDER BY nome");
    const a=await c.query(`SELECT evento_id,to_char(data,'YYYY-MM-DD') AS data,titulo,to_char(hora_inicio,'HH24:MI') AS hora_inicio,to_char(hora_fim,'HH24:MI') AS hora_fim,categoria,fornecedor_id,origem FROM servicos.agenda_google_arquivo
      WHERE calendar_id=$1 AND agenda='food_truck' AND ativo AND data BETWEEN GREATEST($2::date,$4::date) AND $3::date
        AND NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck v WHERE v.organizacao_id=agenda_google_arquivo.organizacao_id AND v.evento_id=agenda_google_arquivo.evento_id)
      ORDER BY data,titulo`,[AGENDA_ASSOCIACAO_ID,de,ate,hoje]);
    const ocupadas=await c.query(`SELECT to_char(data,'YYYY-MM-DD') AS data,categoria,count(*)::int AS n
      FROM servicos.agendamentos_food_truck WHERE data BETWEEN $1 AND $2 AND estado IN ('agendada','confirmada') GROUP BY 1,2
      UNION ALL SELECT to_char(data,'YYYY-MM-DD'),categoria,count(*)::int FROM servicos.fila_espera_food_truck
      WHERE data BETWEEN $1 AND $2 AND estado='convocada' AND prazo_em>now() GROUP BY 1,2`,[de,ate]);
    return {fornecedores:f.rows as Fornecedor[],eventos:a.rows as Evento[],ocupadas:ocupadas.rows as {data:string;categoria:CategoriaFoodTruck;n:number}[],vagas:(await lerParametros(c,ctx.organizacaoId)).vagas};
  });
}

/** Incorpora somente agendamentos futuros expressamente revisados. Não registra comparecimento nem altera o Google. */
export async function conciliarReservas(pool:pg.Pool,ctx:Contexto,escolhas:Escolha[]){
  if(!escolhas.length||escolhas.length>250||new Set(escolhas.map(e=>e.eventoId)).size!==escolhas.length) throw new ErroValidacao('Selecione de 1 a 250 eventos distintos.');
  for(const e of escolhas) if(!e.eventoId||e.eventoId.length>200||!UUID.test(e.fornecedorId)||!categoriaValida(e.categoria)) throw new ErroValidacao('Selecione o fornecedor e a vaga de cada evento.');
  const hoje=hojeLocal();
  // Autoriza antes de ler o Google e verifica que cada ocorrência continua na fonte original.
  const pendentes=await comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    const a=await c.query(`SELECT evento_id,to_char(data,'YYYY-MM-DD') AS data,titulo,to_char(hora_inicio,'HH24:MI') AS hora_inicio,to_char(hora_fim,'HH24:MI') AS hora_fim,categoria,fornecedor_id,origem FROM servicos.agenda_google_arquivo
      WHERE calendar_id=$1 AND evento_id=ANY($2::text[]) AND agenda='food_truck' AND ativo AND data>=$3`,[AGENDA_ASSOCIACAO_ID,escolhas.map(e=>e.eventoId),hoje]);
    if(a.rowCount!==escolhas.length) throw new ErroValidacao('Uma ocorrência não está mais disponível para conciliação.');
    return a.rows as Evento[];
  });
  const dias=[...new Set(pendentes.map(e=>e.data))].sort();
  const atuais=await lerAgendaParaImportar(dias[0],dias[dias.length-1],[]);
  const mapa=new Map(atuais.map(e=>[e.evento_id,e]));
  for(const e of pendentes){
    const atual=mapa.get(e.evento_id);
    if(!atual||atual.data!==e.data||atual.hora_inicio!==e.hora_inicio||atual.hora_fim!==e.hora_fim||atual.titulo!==e.titulo) throw new ErroValidacao('A ocorrência '+e.titulo+' foi alterada no Google. Atualize o arquivo/revise o evento antes de conciliar.');
  }
  return comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    // A mesma trava usada pelo agendamento normal evita dupla ocupação durante a conciliação.
    for(const dia of dias) await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['food_truck:'+ctx.organizacaoId+':'+dia]);
    const parametros=await lerParametros(c,ctx.organizacaoId);
    let n=0;
    for(const escolha of escolhas){
      const e=pendentes.find(x=>x.evento_id===escolha.eventoId)!;
      const categoria=escolha.categoria as CategoriaFoodTruck;
      const atual=await c.query('SELECT evento_id FROM servicos.agenda_google_arquivo WHERE calendar_id=$1 AND evento_id=$2 AND data=$3 AND ativo FOR UPDATE',[AGENDA_ASSOCIACAO_ID,e.evento_id,e.data]);
      if(!atual.rowCount) throw new ErroValidacao('Registro de origem não localizado.');
      const ja=await c.query('SELECT 1 FROM servicos.agendamentos_food_truck WHERE evento_id=$1',[e.evento_id]);
      if(ja.rowCount) throw new ErroValidacao('O evento '+e.titulo+' já está vinculado a uma visita.');
      const fornecedor=(await c.query("SELECT nome,tipo_comida AS categoria FROM servicos.fichas_food_truck WHERE usuario_id=$1",[escolha.fornecedorId])).rows[0];
      if(!fornecedor||!(categoria===fornecedor.categoria||categoria==='livre')) throw new ErroValidacao('A categoria escolhida não é compatível com o fornecedor de '+e.titulo+'.');
      const duplicado=await c.query("SELECT 1 FROM servicos.agendamentos_food_truck WHERE agendado_por=$1 AND data=$2 AND estado IN ('agendada','confirmada')",[escolha.fornecedorId,e.data]);
      if(duplicado.rowCount) throw new ErroValidacao('O fornecedor já possui uma visita nesta data: '+e.titulo+'.');
      // O evento já ocupa vaga no calendário mesmo antes de ser convertido em reserva.
      // Ignorá-lo nesta checagem evita rejeitar a conciliação pelo próprio evento.
      const ocupadas = (await ocupacaoFoodTruck(c, ctx.organizacaoId, e.data, e.data, e.evento_id))[e.data];
      if ((ocupadas?.[categoria] ?? 0) >= parametros.vagas[categoria]) {
        throw new ErroValidacao('Sem capacidade para '+e.titulo+' nesta categoria. Ajuste a seleção.');
      }
      // A reserva foi validada pelo gestor; não confundir confirmação da reserva com presença registrada.
      // Não dispara lembretes ou faltas automáticas imediatamente após a migração.
      const r=await c.query(`INSERT INTO servicos.agendamentos_food_truck(organizacao_id,data,categoria,nome,agendado_por,evento_id,estado,estado_em,lembrete_enviado_em,hora_inicio,hora_fim)
        VALUES($1,$2,$3,$4,$5,$6,'confirmada',now(),now(),$7,$8) RETURNING id`,[ctx.organizacaoId,e.data,categoria,fornecedor.nome,escolha.fornecedorId,e.evento_id,e.hora_inicio,e.hora_fim]);
      await registrar(c,{organizacaoId:ctx.organizacaoId,usuarioId:ctx.usuarioId,acao:'visita_google_conciliada',alvoTipo:'food_truck',alvoId:r.rows[0].id,dados:{eventoId:e.evento_id,data:e.data,categoria,fornecedorId:escolha.fornecedorId}});
      n++;
    }
    return n;
  });
}
