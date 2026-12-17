import { baixarFotoOrdem } from '@/src/ordens_servico/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { modoDaUrl, respostaArquivo } from '@/src/site/resposta_arquivo';

/** Foto da ordem de serviço. Só para contas que alcançam o setor da ordem. */
export async function GET(req: Request, { params }: { params: Promise<{ fotoId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { fotoId } = await params;
  try {
    const foto = await baixarFotoOrdem(obterPool(), ctx, fotoId);
    return foto ? respostaArquivo(foto, modoDaUrl(req)) : new Response('Não encontrado', { status: 404 });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return new Response('Acesso não autorizado', { status: 403 });
    throw erro;
  }
}
