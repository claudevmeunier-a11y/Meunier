import { NextResponse } from 'next/server';
import { obterPool } from '@/src/nucleo/pool';
import { enviarEmail } from '@/src/seguranca/email';
import { AGENDA_ASSOCIACAO_ID, excluirEventoAgenda } from '@/src/servicos/agenda_google';
import { rotinaFoodTruck } from '@/src/servicos/food_truck_rotina';

export const dynamic = 'force-dynamic';

/**
 * Lembretes, faltas automáticas e prazos da fila do Food Truck. Exige CRON_SECRET no cabeçalho.
 * O plano Hobby do Vercel só aceita agendamentos diários: por isso há um por hora, das 10h às 18h, no vercel.json.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  }
  const r = await rotinaFoodTruck(obterPool(), new Date(), enviarEmail, (eventoId) => excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId }));
  const falhou = r.falhasEmail + r.falhasAgenda + r.falhasOrganizacao > 0;
  if (falhou) console.error('Rotina do Food Truck com falhas', r);
  return NextResponse.json(r, { status: r.falhasOrganizacao > 0 ? 500 : 200 });
}
