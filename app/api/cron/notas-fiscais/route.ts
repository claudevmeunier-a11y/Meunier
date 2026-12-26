import { NextResponse } from 'next/server';
import { capturarNotas } from '@/src/fiscal/captura';
import { obterPool } from '@/src/nucleo/pool';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Captura diária, só dos e-mails enviados à contabilidade pela caixa da administração. Exige CRON_SECRET no cabeçalho.
 * A caixa é de uma única associação (MEUNIER_ORG_ID): a rotina nunca percorre as demais organizações.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  }
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return NextResponse.json({ erro: 'MEUNIER_ORG_ID ausente' }, { status: 500 });
  try {
    // Só as mensagens mais recentes: a rotina é diária e precisa caber em 60 segundos.
    const r = await capturarNotas(
      obterPool(),
      { organizacaoId, usuarioId: null, rotina: true },
      { pastas: [], comRepasse: true, limitePorPasta: 25 },
    );
    // Nomes de arquivos e assuntos ficam fora da resposta.
    return NextResponse.json({ ...r, falhas: r.falhas.length });
  } catch (e) {
    console.error('Captura automática de notas não concluída', e);
    return NextResponse.json({ erro: 'captura não concluída' }, { status: 500 });
  }
}
