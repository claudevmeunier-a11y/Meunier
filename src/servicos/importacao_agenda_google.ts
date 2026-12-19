import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { AGENDA_ASSOCIACAO_ID, lerCredenciais, obterToken } from './agenda_google';
import { categoriaPeloTitulo } from './publicacao_agenda/padronizacao_cores';
import { dataValida } from '../painel/datas';

type Categoria = 'salgado' | 'doce' | 'livre';
type Fornecedor = { id: string; nome: string; categoria: Categoria };
export type EventoArquivo = {
  evento_id: string; data: string; titulo: string; inicio_original: string; fim_original: string | null;
  hora_inicio: string | null; hora_fim: string | null; descricao: string | null; local: string | null;
  color_id: string | null; origem: string | null; recorrencia_id: string | null;
  agenda: 'associacao' | 'restaurante' | 'food_truck' | 'revisar'; categoria: Categoria | null; fornecedor_id: string | null;
};
type EventoBruto = {
  id: string; status?: string; summary?: string; description?: string; location?: string; colorId?: string;
  start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string };
  recurringEventId?: string; visibility?: string; extendedProperties?: { private?: Record<string,string> };
};
const normalizar = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/ +/g,' ');
function instante(v: string): { data: string; hora: string | null } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return {data:v,hora:null};
  const partes = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(v));
  const p=(t:string)=>partes.find(x=>x.type===t)?.value ?? '';
  return {data:p('year')+'-'+p('month')+'-'+p('day'),hora:p('hour')+':'+p('minute')};
}
export function classificarImportado(e: EventoBruto, fornecedores: Fornecedor[]): Pick<EventoArquivo,'agenda'|'categoria'|'fornecedor_id'> {
  if(e.visibility==='private'||e.visibility==='confidential') return {agenda:'revisar',categoria:null,fornecedor_id:null};
  const t=e.summary ?? '';
  const nome=normalizar(t);
  // Só vínculo inequívoco pelo nome completo normalizado; apelidos e homônimos ficam em revisão.
  const f=fornecedores.filter(x=>normalizar(x.nome)===nome && nome.length>=3);
  if (f.length===1) return {agenda:'food_truck',categoria:f[0].categoria,fornecedor_id:f[0].id};
  const porTitulo=categoriaPeloTitulo(t);
  if (porTitulo.foodTruck) {
    // Cor é a categoria registrada historicamente na agenda oficial; valores conflitantes exigem revisão.
    const cor: Categoria | null = e.colorId==='4'?'doce':e.colorId==='5'||e.colorId==='6'?'salgado':e.colorId==='10'?'livre':null;
    const categoria=cor && porTitulo.categoria && cor!==porTitulo.categoria?null:cor ?? porTitulo.categoria;
    return {agenda:'food_truck',categoria,fornecedor_id:null};
  }
  if (f.length>1) return {agenda:'revisar',categoria:null,fornecedor_id:null};
  if (/restaurante/i.test(t)) return {agenda:'restaurante',categoria:null,fornecedor_id:null};
  return {agenda:'associacao',categoria:null,fornecedor_id:null};
}
export function converterEvento(e: EventoBruto, fornecedores: Fornecedor[]): EventoArquivo | null {
  const inicio=e.start?.dateTime ?? e.start?.date;
  if (!inicio||e.status==='cancelled'||!e.id) return null;
  const ini=instante(inicio);
  const fim=e.end?.dateTime??e.end?.date??null;
  const end=fim?instante(fim):null;
  return {evento_id:e.id,data:ini.data,titulo:e.summary??'(sem título)',inicio_original:inicio,fim_original:fim,
    hora_inicio:ini.hora,hora_fim:end?.data===ini.data?end.hora:null,descricao:e.description??null,local:e.location??null,
    color_id:e.colorId??null,origem:e.extendedProperties?.private?.origem??null,recorrencia_id:e.recurringEventId??null,...classificarImportado(e,fornecedores)};
}
export function validarPeriodoImportacao(de:string,ate:string) {
  if (!dataValida(de)||!dataValida(ate)||de>ate||de<'2000-01-01'||ate>'2100-12-31') throw new ErroValidacao('Informe um período válido entre 2000 e 2100.');
}
export async function lerAgendaParaImportar(de:string,ate:string,fornecedores:Fornecedor[], buscar:typeof fetch=fetch, token?:string): Promise<EventoArquivo[]> {
  validarPeriodoImportacao(de,ate);
  const acesso=token??await obterToken(lerCredenciais(),buscar);
  const fim=new Date(ate+'T00:00:00Z'); fim.setUTCDate(fim.getUTCDate()+1);
  const eventos=new Map<string,EventoArquivo>(); let pagina:string|undefined;
  for(let i=0;i<100;i++){
    const q=new URLSearchParams({timeMin:de+'T00:00:00-03:00',timeMax:fim.toISOString().slice(0,10)+'T00:00:00-03:00',singleEvents:'true',orderBy:'startTime',maxResults:'250',showDeleted:'false',
      fields:'nextPageToken,items(id,status,summary,description,location,colorId,start,end,recurringEventId,visibility,extendedProperties)'});
    if(pagina) q.set('pageToken',pagina);
    const r=await buscar('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(AGENDA_ASSOCIACAO_ID)+'/events?'+q,{headers:{Authorization:'Bearer '+acesso},cache:'no-store'});
    if(!r.ok) throw new Error('Falha ao consultar agenda oficial ('+r.status+')');
    const res=await r.json() as {items?:EventoBruto[];nextPageToken?:string};
    for(const item of res.items??[]){const e=converterEvento(item,fornecedores); if(e&&e.data>=de&&e.data<=ate) eventos.set(e.evento_id,e);}
    pagina=res.nextPageToken; if(!pagina) return [...eventos.values()];
  }
  throw new Error('Período muito extenso: divida a importação em intervalos menores para não perder eventos.');
}
export async function prepararImportacao(pool:pg.Pool,ctx:Contexto,de:string,ate:string) {
  validarPeriodoImportacao(de,ate);
  const dados=await comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    const f=await c.query('SELECT usuario_id AS id,nome,tipo_comida AS categoria FROM servicos.fichas_food_truck');
    const a=await c.query('SELECT evento_id FROM servicos.agenda_google_arquivo WHERE calendar_id=$1',[AGENDA_ASSOCIACAO_ID]);
    const v=await c.query('SELECT evento_id FROM servicos.agendamentos_food_truck WHERE evento_id IS NOT NULL');
    return {fornecedores:f.rows as Fornecedor[],arquivados:new Set<string>(a.rows.map(x=>x.evento_id)),visitas:new Set<string>(v.rows.map(x=>x.evento_id))};
  });
  const eventos=await lerAgendaParaImportar(de,ate,dados.fornecedores);
  return eventos.map(e=>({...e,arquivado:dados.arquivados.has(e.evento_id),vinculado:dados.visitas.has(e.evento_id)}));
}
export async function arquivarAgenda(pool:pg.Pool,ctx:Contexto,de:string,ate:string,confirmarTotal:number) {
  const eventos=await prepararImportacao(pool,ctx,de,ate);
  if(eventos.length!==confirmarTotal) throw new ErroValidacao('A agenda mudou desde a prévia. Consulte novamente antes de importar.');
  return comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    const r=await c.query(`INSERT INTO servicos.agenda_google_arquivo (organizacao_id,calendar_id,evento_id,data,titulo,inicio_original,fim_original,hora_inicio,hora_fim,descricao,local,color_id,origem,recorrencia_id,agenda,categoria,fornecedor_id,importado_por)
      SELECT $1,$2,e.evento_id,e.data,e.titulo,e.inicio_original,e.fim_original,e.hora_inicio,e.hora_fim,e.descricao,e.local,e.color_id,e.origem,e.recorrencia_id,e.agenda,e.categoria,e.fornecedor_id,$3
      FROM jsonb_to_recordset($4::jsonb) AS e(evento_id text,data date,titulo text,inicio_original text,fim_original text,hora_inicio time,hora_fim time,descricao text,local text,color_id text,origem text,recorrencia_id text,agenda text,categoria text,fornecedor_id uuid)
      ON CONFLICT (organizacao_id,calendar_id,evento_id) DO NOTHING`,[ctx.organizacaoId,AGENDA_ASSOCIACAO_ID,ctx.usuarioId,JSON.stringify(eventos)]);
    await registrar(c,{organizacaoId:ctx.organizacaoId,usuarioId:ctx.usuarioId,acao:'agenda_google_arquivada',alvoTipo:'agenda_oficial',dados:{de,ate,total:eventos.length,novos:r.rowCount??0}});
    return {total:eventos.length,novos:r.rowCount??0};
  });
}
export async function listarArquivoGoogle(pool:pg.Pool,ctx:Contexto,de:string,ate:string) {
  validarPeriodoImportacao(de,ate);
  return comOrganizacao(pool,ctx.organizacaoId,async c=>{
    await exigir(c,ctx,'sistema.configurar');
    const r=await c.query(`SELECT evento_id,to_char(data,'YYYY-MM-DD') AS data,titulo,to_char(hora_inicio,'HH24:MI') AS hora_inicio,agenda,categoria,fornecedor_id,origem FROM servicos.agenda_google_arquivo WHERE data BETWEEN $1 AND $2 ORDER BY data,hora_inicio NULLS FIRST,titulo`,[de,ate]);
    return r.rows as Pick<EventoArquivo,'evento_id'|'data'|'titulo'|'hora_inicio'|'agenda'|'categoria'|'fornecedor_id'|'origem'>[];
  });
}
