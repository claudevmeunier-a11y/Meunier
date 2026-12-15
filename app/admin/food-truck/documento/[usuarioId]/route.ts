import { baixarDocumentoFicha } from '@/src/servicos/food_truck_ficha';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { modoDaUrl, respostaArquivo } from '@/src/site/resposta_arquivo';

const UUID = /^[0-9a-f-]{36}$/i;

/** Documento de identificação do responsável pelo Food Truck. Exige food_truck.documentos. ?modo=visualizar abre no visualizador interno. */
export async function GET(req: Request, { params }: { params: Promise<{ usuarioId: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { usuarioId } = await params;
  if (!UUID.test(usuarioId)) return new Response('Não encontrado', { status: 404 });
  const modo = modoDaUrl(req);
  const arquivo = await baixarDocumentoFicha(obterPool(), ctx, usuarioId, modo);
  if (!arquivo) return new Response('Não encontrado', { status: 404 });
  return respostaArquivo(arquivo, modo);
}
