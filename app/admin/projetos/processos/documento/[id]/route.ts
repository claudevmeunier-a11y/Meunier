import { baixarDocumentoObra } from '@/src/obras/processos';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { exigirAdministracao } from '@/src/site/sessao';
import { respostaArquivo } from '@/src/site/resposta_arquivo';

/** Documento de processo de obra para o Setor de Obras e o Jurídico. Auditado. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  try {
    const arquivo = await baixarDocumentoObra(obterPool(), ctx, (await params).id, 'setores');
    return arquivo ? respostaArquivo(arquivo, 'baixar') : new Response('Não encontrado', { status: 404 });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return new Response('Acesso não autorizado', { status: 403 });
    throw erro;
  }
}
