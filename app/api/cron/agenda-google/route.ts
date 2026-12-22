import { NextResponse } from 'next/server';
import { obterPool } from '@/src/nucleo/pool';
import { sincronizarAgendaGoogle } from '@/src/servicos/sincronizacao_agenda_google';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const segredo=process.env.CRON_SECRET;
  if(!segredo || req.headers.get('authorization')!==`Bearer ${segredo}`)
    return NextResponse.json({erro:'não autorizado'},{status:401});
  const pool=obterPool();
  const orgs=await pool.query("SELECT id FROM plataforma.organizacoes WHERE status='ativa'");
  const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  // Inclui as recorrências já publicadas nos dois próximos anos civis.
  const fim=`${Number(hoje.slice(0,4))+2}-12-31`;
  const resultado={organizacoes:0,lidos:0,atualizados:0,desativados:0,falhas:0};
  for(const org of orgs.rows as {id:string}[]){
    try {
      const r=await sincronizarAgendaGoogle(pool,org.id,hoje,fim);
      resultado.organizacoes++;resultado.lidos+=r.lidos;resultado.atualizados+=r.atualizados;resultado.desativados+=r.desativados;
    }catch(e){resultado.falhas++;console.error('Falha ao sincronizar agenda da organização',org.id,e);}
  }
  return NextResponse.json(resultado,{status:resultado.falhas?500:200});
}
