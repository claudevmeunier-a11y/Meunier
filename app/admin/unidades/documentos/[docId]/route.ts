import { baixarDocumentoUnidade } from '@/src/cadastro/documentos_unidade';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Download de documento de unidade. Só com a permissão do setor do documento. */
export async function GET(_req: Request, { params }: { params: Promise<{ docId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { docId } = await params;
  if (!UUID.test(docId)) return new Response('Não encontrado', { status: 404 });
  const arquivo = await baixarDocumentoUnidade(obterPool(), ctx, docId);
  if (!arquivo) return new Response('Não encontrado', { status: 404 });
  const nome = arquivo.nome.replace(/["\r\n]/g, '_');
  return new Response(new Uint8Array(arquivo.dados), {
    headers: { 'Content-Type': arquivo.tipo, 'Content-Disposition': `attachment; filename="${nome}"`, 'Cache-Control': 'no-store' },
  });
}
