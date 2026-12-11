'use server';
import { redirect } from 'next/navigation';
import { anexarDocumentoUnidade, SETORES_UNIDADE } from '@/src/cadastro/documentos_unidade';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export async function anexarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const unidadeId = String(fd.get('unidade'));
  const setor = String(fd.get('setor'));
  const destino = `/admin/unidades/${unidadeId}/documentos`;
  const arquivo = fd.get('arquivo');
  if (!(SETORES_UNIDADE as readonly string[]).includes(setor)) redirect(`${destino}?erro=${encodeURIComponent('Setor inválido.')}`);
  if (!(arquivo instanceof File) || arquivo.size === 0) redirect(`${destino}?erro=${encodeURIComponent('Escolha um arquivo.')}`);
  try {
    const dados = Buffer.from(await (arquivo as File).arrayBuffer());
    await anexarDocumentoUnidade(obterPool(), ctx, { unidadeId, setor, nomeArquivo: (arquivo as File).name, dados });
  } catch (erro) {
    redirect(`${destino}?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao anexar.')}`);
  }
  redirect(`${destino}?ok=${encodeURIComponent('Documento anexado.')}`);
}
