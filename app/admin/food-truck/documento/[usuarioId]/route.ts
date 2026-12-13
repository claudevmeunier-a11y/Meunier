import { baixarDocumentoFicha } from '@/src/servicos/food_truck_ficha';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Documento de identificação do responsável pelo Food Truck. Exige food_truck.documentos. */
export async function GET(_req: Request, { params }: { params: Promise<{ usuarioId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { usuarioId } = await params;
  if (!UUID.test(usuarioId)) return new Response('Não encontrado', { status: 404 });
  const arquivo = await baixarDocumentoFicha(obterPool(), ctx, usuarioId);
  if (!arquivo) return new Response('Não encontrado', { status: 404 });
  const nome = arquivo.nome.replace(/["\r\n]/g, '_');
  return new Response(new Uint8Array(arquivo.dados), {
    headers: {
      'Content-Type': arquivo.tipo,
      'Content-Disposition': `attachment; filename="${nome}"`,
      'Cache-Control': 'no-store',
    },
  });
}
