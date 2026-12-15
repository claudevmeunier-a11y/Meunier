import { baixarContrato } from '@/src/contratos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { modoDaUrl, respostaArquivo } from '@/src/site/resposta_arquivo';

const UUID = /^[0-9a-f-]{36}$/i;

/** PDF do contrato. Exige a permissão de ver. ?modo=visualizar abre no visualizador; sem ele, baixa. Auditado. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const modo = modoDaUrl(req);
  try {
    const arquivo = await baixarContrato(obterPool(), ctx, id, modo);
    if (!arquivo) return new Response('Não encontrado', { status: 404 });
    return respostaArquivo({ ...arquivo, tipo: 'application/pdf' }, modo);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return new Response('Acesso não autorizado', { status: 403 });
    throw erro;
  }
}
