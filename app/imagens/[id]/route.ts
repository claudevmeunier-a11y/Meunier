import { imagemPublicada } from '@/src/conteudo/servico';
import { obterPool } from '@/src/nucleo/pool';

const UUID = /^[0-9a-f-]{36}$/i;

/** Foto publicada do site. Só entrega imagens com estado 'publicada' da organização do site. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId || !UUID.test(id)) return new Response('Não encontrada', { status: 404 });
  const imagem = await imagemPublicada(obterPool(), organizacaoId, id);
  if (!imagem) return new Response('Não encontrada', { status: 404 });
  return new Response(new Uint8Array(imagem.dados), {
    headers: {
      'Content-Type': imagem.tipo,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
