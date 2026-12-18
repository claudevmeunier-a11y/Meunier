'use server';
import { redirect } from 'next/navigation';
import { enviarImagem, publicarImagem } from '@/src/conteudo/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/configuracoes/conteudo/fotos?${tipo}=${encodeURIComponent(msg)}`);
}

export async function enviarFotoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar('erro', 'Escolha um arquivo.');
  let mensagem: string;
  let tipo: 'ok' | 'erro' = 'ok';
  try {
    const dados = Buffer.from(await arquivo.arrayBuffer());
    const id = await enviarImagem(obterPool(), ctx, { nome: arquivo.name, dados, legenda: String(fd.get('legenda') ?? '') });
    mensagem = `Foto enviada. ID: ${id}. Peça para outra pessoa publicar.`;
  } catch (erro) {
    tipo = 'erro';
    mensagem = erro instanceof Error ? erro.message : 'Falha ao enviar.';
  }
  voltar(tipo, mensagem);
}

export async function publicarFotoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await publicarImagem(obterPool(), ctx, String(fd.get('id')));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao publicar.');
  }
  voltar('ok', 'Foto publicada.');
}
