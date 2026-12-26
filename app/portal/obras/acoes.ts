'use server';
import { redirect } from 'next/navigation';
import { abrirProcessoObra, agirNoProcessoObra, anexarDocumentoObra, type ArquivoObra } from '@/src/obras/processos';
import { lerArquivo } from '@/src/obras/formulario';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

async function executar(id: string | null, feito: () => Promise<string>): Promise<never> {
  let tipo = 'ok';
  let msg: string;
  try {
    msg = await feito();
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao enviar.';
  }
  redirect(`/portal/obras?${id ? `processo=${encodeURIComponent(id)}&` : ''}${tipo}=${encodeURIComponent(msg)}`);
}

async function contexto() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/obras');
  return sessao.ctx;
}

export async function abrirAcao(fd: FormData): Promise<void> {
  const ctx = await contexto();
  await executar(null, async () => {
    const arquivos = [await lerArquivo(fd, 'projeto', 'projeto'), await lerArquivo(fd, 'art', 'art_rrt')].filter((a): a is ArquivoObra => a !== null);
    const { protocolo } = await abrirProcessoObra(obterPool(), ctx, {
      unidadeId: String(fd.get('unidadeId') ?? ''), titulo: String(fd.get('titulo') ?? ''), descricao: String(fd.get('descricao') ?? ''), arquivos,
    });
    return `Processo enviado. Protocolo ${protocolo}.`;
  });
}

export async function responderAcao(fd: FormData): Promise<void> {
  const ctx = await contexto();
  const id = String(fd.get('id') ?? '');
  await executar(id, async () => {
    await agirNoProcessoObra(obterPool(), ctx, id, String(fd.get('acao') ?? ''), String(fd.get('mensagem') ?? ''));
    return 'Resposta enviada ao Setor de Obras.';
  });
}

export async function anexarAcao(fd: FormData): Promise<void> {
  const ctx = await contexto();
  const id = String(fd.get('id') ?? '');
  await executar(id, async () => {
    const arquivo = await lerArquivo(fd, 'arquivo', String(fd.get('tipo') ?? 'outro'));
    if (!arquivo) throw new Error('Escolha o arquivo.');
    await anexarDocumentoObra(obterPool(), ctx, id, arquivo);
    return 'Documento anexado.';
  });
}
