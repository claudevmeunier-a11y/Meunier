import { NextResponse } from 'next/server';
import { obterPool } from '@/src/nucleo/pool';
import { enviarEmail } from '@/src/seguranca/email';
import { AGENDA_ASSOCIACAO_ID, excluirEventoAgenda } from '@/src/servicos/agenda_google';
import { processarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { rotinaFoodTruck } from '@/src/servicos/food_truck_rotina';
import { publicarVisitasPendentes } from '@/src/servicos/publicacao_agenda/pendentes';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Lembretes, faltas automáticas e prazos da fila do Food Truck. Exige CRON_SECRET no cabeçalho.
 * O plano Hobby do Vercel só aceita agendamentos diários: por isso há um por hora, das 10h às 18h, no vercel.json.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  }
  const pool = obterPool();
  const r = await rotinaFoodTruck(pool, new Date(), enviarEmail, (eventoId) => excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId }));
  const notificacoes = { enviados: 0, pendentes: 0, falhas: 0 };
  const orgs = await pool.query("SELECT id FROM plataforma.organizacoes WHERE status='ativa'");
  const agenda = { publicados: 0, falhas: 0 };
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  for (const org of orgs.rows as {id:string}[]) {
    try { const a=await publicarVisitasPendentes(pool,org.id,hoje); agenda.publicados+=a.publicados; agenda.falhas+=a.falhas; }
    catch { agenda.falhas++; }
    try { const n=await processarNotificacoesFoodTruck(pool,org.id,enviarEmail); notificacoes.enviados+=n.enviados; notificacoes.pendentes+=n.pendentes; }
    catch { notificacoes.falhas++; }
  }
  const falhou = r.falhasEmail + r.falhasAgenda + r.falhasOrganizacao > 0;
  if (falhou) console.error('Rotina do Food Truck com falhas', r);
  return NextResponse.json({...r, notificacoes, agenda}, { status: r.falhasOrganizacao > 0 ? 500 : 200 });
}
