import { NextResponse } from 'next/server';
import { enviarAvisosDeAniversario, hojeEmSaoPaulo } from '@/src/cadastro/aniversarios';
import { obterPool } from '@/src/nucleo/pool';
import { enviarEmail } from '@/src/seguranca/email';

export const dynamic = 'force-dynamic';

/** Chamado todo dia pela manhã pelo agendamento do Vercel. Exige CRON_SECRET no cabeçalho. */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  }
  const resultado = await enviarAvisosDeAniversario(obterPool(), hojeEmSaoPaulo(), enviarEmail);
  return NextResponse.json(resultado);
}
