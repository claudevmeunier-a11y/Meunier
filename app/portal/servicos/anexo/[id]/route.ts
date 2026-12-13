import { baixarAnexoOcorrencia } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Anexo de um pedido: o próprio morador ou quem analisa. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) return new Response('Não encontrado', { status: 404 });
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const arquivo = await baixarAnexoOcorrencia(obterPool(), sessao.ctx, id);
  if (!arquivo) return new Response('Não encontrado', { status: 404 });
  const nome = arquivo.nome.replace(/["\r\n]/g, '_');
  return new Response(new Uint8Array(arquivo.dados), {
    headers: {
      'Content-Type': arquivo.tipo,
      'Content-Disposition': `inline; filename="${nome}"`,
      'Cache-Control': 'no-store',
    },
  });
}
