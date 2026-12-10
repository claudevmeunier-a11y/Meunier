import { decisaoPdfMudanca } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** PDF da decisão (cópia arquivada). Só para a administração com servicos.decidir. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const pdf = await decisaoPdfMudanca(obterPool(), ctx, id);
  if (!pdf) return new Response('Decisão ainda não emitida', { status: 404 });
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="decisao-${id}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}
