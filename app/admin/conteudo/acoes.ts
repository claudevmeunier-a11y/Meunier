'use server';
import { redirect } from 'next/navigation';
import { BLOCOS_CONTEUDO, devolverParaRascunho, enviarParaRevisao, publicar, salvarRascunho, type BlocoConteudo } from '@/src/conteudo/servico';
import { dadosDoFormulario } from '@/src/conteudo/modelo';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoAtual } from '@/src/site/sessao';

type Acao = (ctx: { organizacaoId: string; usuarioId: string }, fd: FormData) => Promise<void>;

/** Executa a ação com a sessão atual e volta à tela com a mensagem de resultado. */
async function executar(fd: FormData, acao: Acao, rotulo: string): Promise<never> {
  const sessao = await sessaoAtual();
  if (!sessao) redirect('/entrar');
  let msg = `${rotulo}: feito.`;
  let tipo = 'ok';
  try {
    await acao(sessao.ctx, fd);
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha inesperada.';
  }
  redirect(`/admin/conteudo?${tipo}=${encodeURIComponent(msg)}`);
}

export async function salvarAcao(fd: FormData): Promise<void> {
  const chave = String(fd.get('chave')) as BlocoConteudo;
  const campos: Record<string, string> = {};
  for (const [nome, valor] of fd.entries()) if (typeof valor === 'string') campos[nome] = valor;
  return executar(fd, async (ctx) => {
    if (!(BLOCOS_CONTEUDO as readonly string[]).includes(chave)) throw new Error('Bloco desconhecido.');
    await salvarRascunho(obterPool(), ctx, chave, dadosDoFormulario(chave, campos));
  }, 'Rascunho salvo');
}

export async function enviarAcao(fd: FormData): Promise<void> {
  return executar(fd, (ctx) => enviarParaRevisao(obterPool(), ctx, String(fd.get('versao'))), 'Enviado para revisão');
}

export async function publicarAcao(fd: FormData): Promise<void> {
  return executar(fd, (ctx) => publicar(obterPool(), ctx, String(fd.get('versao'))), 'Publicado');
}

export async function devolverAcao(fd: FormData): Promise<void> {
  return executar(fd, (ctx) => devolverParaRascunho(obterPool(), ctx, String(fd.get('versao'))), 'Devolvido ao autor');
}
