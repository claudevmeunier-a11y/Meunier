'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { salvarMarca } from '@/src/servicos/marca';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/configuracoes';

export async function trocarMarcaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const arquivo = fd.get('arquivo');
  let aviso = 'Logomarca trocada. As cores do sistema foram atualizadas.';
  try {
    if (!(arquivo instanceof File)) throw new ErroValidacao('Escolha o arquivo da logomarca.');
    await salvarMarca(obterPool(), sessao.ctx, {
      logo: Buffer.from(await arquivo.arrayBuffer()),
      logoTipo: arquivo.type,
      corPrincipal: String(fd.get('corPrincipal') ?? ''),
      corDestaque: String(fd.get('corDestaque') ?? ''),
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) {
      redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    }
    throw erro;
  }
  revalidatePath('/', 'layout');
  redirect(`${CAMINHO}?ok=${encodeURIComponent(aviso)}`);
}
