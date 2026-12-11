import { baixarVersaoAdministracao } from '@/src/biblioteca/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Download de uma versão para revisão. Só administração com biblioteca.ver. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const arquivo = await baixarVersaoAdministracao(obterPool(), ctx, id);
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
