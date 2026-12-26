import { baixarAnexoFiscalizacao } from '@/src/obras/fiscalizacao';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { exigirAdministracao } from '@/src/site/sessao';
import { respostaArquivo } from '@/src/site/resposta_arquivo';

/** Foto ou documento de um caso de fiscalização. Auditado. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  try {
    const arquivo = await baixarAnexoFiscalizacao(obterPool(), ctx, (await params).id);
    return arquivo ? respostaArquivo(arquivo, 'baixar') : new Response('Não encontrado', { status: 404 });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return new Response('Acesso não autorizado', { status: 403 });
    throw erro;
  }
}
