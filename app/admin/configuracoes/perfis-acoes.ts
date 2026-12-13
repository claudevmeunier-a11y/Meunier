'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { salvarMatrizDeControle } from '@/src/identidade/controle_perfis';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/configuracoes';

/** Recebe as caixas marcadas (p|perfil|permissao) e grava só as diferenças. */
export async function salvarPerfisAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const desejado: Array<{ perfil: string; permissao: string }> = [];
  for (const [chave, valor] of fd.entries()) {
    if (valor !== 'on' || !chave.startsWith('p|')) continue;
    const [, perfil, permissao] = chave.split('|');
    if (perfil && permissao) desejado.push({ perfil, permissao });
  }
  try {
    const mudancas = await salvarMatrizDeControle(obterPool(), sessao.ctx, desejado);
    revalidatePath('/', 'layout');
    const aviso = mudancas === 0 ? 'Nada foi alterado.' : `Permissões salvas (${mudancas} alteração(ões)).`;
    redirect(`${CAMINHO}?ok=${encodeURIComponent(aviso)}#cfg-perfis`);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) {
      redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}#cfg-perfis`);
    }
    throw erro;
  }
}
