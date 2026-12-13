'use server';
import { redirect } from 'next/navigation';
import { CATEGORIAS_BIBLIOTECA, enviarVersao, excluirDocumento, publicarVersao, type CategoriaBiblioteca } from '@/src/biblioteca/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/biblioteca?${tipo}=${encodeURIComponent(msg)}`);
}

export async function enviarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  const documentoId = String(fd.get('documento') ?? '') || undefined;
  const categoria = String(fd.get('categoria') ?? '') as CategoriaBiblioteca;
  const titulo = String(fd.get('titulo') ?? '');
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar('erro', 'Escolha um arquivo.');
  try {
    const dados = Buffer.from(await (arquivo as File).arrayBuffer());
    await enviarVersao(obterPool(), ctx, {
      documentoId,
      categoria: (CATEGORIAS_BIBLIOTECA as readonly string[]).includes(categoria) ? categoria : undefined,
      titulo,
      nomeArquivo: (arquivo as File).name,
      dados,
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao enviar.');
  }
  voltar('ok', 'Versão enviada. Ela só aparece para os moradores depois de publicada por outro administrador.');
}

export async function publicarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await publicarVersao(obterPool(), ctx, String(fd.get('versao')));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao publicar.');
  }
  voltar('ok', 'Versão publicada.');
}

export async function excluirDocumentoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await excluirDocumento(obterPool(), ctx, String(fd.get('documento')));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao excluir.');
  }
  voltar('ok', 'Documento excluído da biblioteca. O histórico foi mantido.');
}
