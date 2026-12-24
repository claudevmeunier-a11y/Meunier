import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { obterPool } from '@/src/nucleo/pool';
import { avisarSetor, enviarEmail } from '@/src/seguranca/email';
import { urlPublica } from '@/src/site/url_publica';
import { processarPedidoCadastroEmail } from '@/src/servicos/food_truck_cadastro_email';
import { mensagemDoProvedor } from '@/src/servicos/food_truck_cadastro_email_entrada';

export const dynamic = 'force-dynamic';

function tokenValido(recebido: string | null, esperado: string): boolean {
  if (!recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Recebe, do provedor de e-mail (Zoho), cada mensagem enviada ao endereço do Food Truck.
 * Desligado por padrão: só responde com MEUNIER_FT_CADASTRO_EMAIL=1.
 * Exige o token MEUNIER_FT_EMAIL_TOKEN (cabeçalho Authorization: Bearer ... ou ?token=).
 */
export async function POST(req: Request) {
  const esperado = process.env.MEUNIER_FT_EMAIL_TOKEN;
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  const endereco = (process.env.MEUNIER_FT_EMAIL_ENDERECO ?? '').toLowerCase();
  if (process.env.MEUNIER_FT_CADASTRO_EMAIL !== '1' || !esperado || !organizacaoId || !endereco) {
    return NextResponse.json({ erro: 'indisponível' }, { status: 404 });
  }
  const auth = req.headers.get('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7) : new URL(req.url).searchParams.get('token');
  if (!tokenValido(token, esperado)) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });

  let corpo: unknown;
  try { corpo = await req.json(); } catch { return NextResponse.json({ erro: 'corpo inválido' }, { status: 400 }); }
  const m = mensagemDoProvedor(corpo);
  if (!m) return NextResponse.json({ erro: 'mensagem não reconhecida' }, { status: 400 });
  if (!m.para.some((p) => p.includes(endereco))) return NextResponse.json({ resultado: 'ignorado', motivo: 'outro destinatário' });

  const resultado = await processarPedidoCadastroEmail(
    obterPool(),
    organizacaoId,
    m,
    {
      responder: (p) => enviarEmail(p),
      avisarAdministracao: (p) => avisarSetor('MEUNIER_EMAIL_ADMIN', p),
    },
    { urlPublica: urlPublica(), dominioProprio: endereco.split('@')[1] ?? '' },
  );
  return NextResponse.json({ resultado: resultado.resultado });
}
