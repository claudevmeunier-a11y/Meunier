import { notFound } from 'next/navigation';
import { baixarVersaoPublicada } from '@/src/biblioteca/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { modoDaUrl, respostaArquivo } from '@/src/site/resposta_arquivo';

export const dynamic = 'force-dynamic';

/** Documento publicado da biblioteca, para quem tem biblioteca.ver. ?modo=visualizar abre no visualizador; sem ele, baixa. */
export async function GET(req: Request, { params }: { params: Promise<{ versaoId: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { versaoId } = await params;
  const modo = modoDaUrl(req);
  try {
    const r = await baixarVersaoPublicada(obterPool(), sessao.ctx, versaoId, modo);
    if (!r) notFound();
    return respostaArquivo(r, modo);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) notFound();
    throw erro;
  }
}
