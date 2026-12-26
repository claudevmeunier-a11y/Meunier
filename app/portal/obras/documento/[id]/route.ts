import { baixarDocumentoObra } from '@/src/obras/processos';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { sessaoBase } from '@/src/site/sessao';
import { respostaArquivo } from '@/src/site/resposta_arquivo';

/** Documento de um processo do próprio morador. Auditado. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) return new Response('Não autorizado', { status: 401 });
  try {
    const arquivo = await baixarDocumentoObra(obterPool(), sessao.ctx, (await params).id, 'morador');
    return arquivo ? respostaArquivo(arquivo, 'baixar') : new Response('Não encontrado', { status: 404 });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return new Response('Acesso não autorizado', { status: 403 });
    throw erro;
  }
}
