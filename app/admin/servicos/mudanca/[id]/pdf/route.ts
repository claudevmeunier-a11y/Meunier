import { protocoloPdfMudanca } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Protocolo em PDF da autorização de mudança. Só para a administração com servicos.decidir. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const pdf = await protocoloPdfMudanca(obterPool(), ctx, id);
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="protocolo-${id}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}
