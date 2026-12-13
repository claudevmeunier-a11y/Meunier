import { baixarProjeto } from '@/src/projetos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;

/** Download do PDF do projeto. Exige projetos.ver. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Não encontrado', { status: 404 });
  const arquivo = await baixarProjeto(obterPool(), ctx, id);
  if (!arquivo) return new Response('Não encontrado', { status: 404 });
  const nome = arquivo.nome.replace(/["\r\n]/g, '_');
  return new Response(new Uint8Array(arquivo.dados), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nome}"`,
      'Cache-Control': 'no-store',
    },
  });
}
