import { fotoVisitaAgenda } from '@/src/servicos/food_truck_central';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { podeConsultarAgendaOficial } from '@/src/painel/agenda-acesso';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{visitaId:string}>}){
 const s=await sessaoBase();const id=(await params).visitaId;
 if(!s||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null,{status:404});
 const pool=obterPool();
 const p=await comOrganizacao(pool,s.ctx.organizacaoId,c=>permissoesEfetivas(c,s.ctx));
 if(!podeConsultarAgendaOficial(p))return new Response(null,{status:404});
 const confirmada=await comOrganizacao(pool,s.ctx.organizacaoId,async c=>Boolean((await c.query("SELECT 1 FROM servicos.agendamentos_food_truck WHERE organizacao_id=$1 AND id=$2 AND estado='confirmada'",[s.ctx.organizacaoId,id])).rowCount));if(!confirmada)return new Response(null,{status:404});
 const foto=await fotoVisitaAgenda(pool,s.ctx,id,true).catch(()=>null);
 if(!foto||!['image/jpeg','image/png','image/webp'].includes(foto.tipo))return new Response(null,{status:404});
 return new Response(new Uint8Array(foto.dados),{headers:{'Content-Type':foto.tipo,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}