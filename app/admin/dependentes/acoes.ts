'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { informarDadosDependente } from '@/src/cadastro/dependentes_sem_dados';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/dependentes';

export async function informarDependenteAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await informarDadosDependente(obterPool(), ctx, String(fd.get('id') ?? ''), String(fd.get('nascimento') ?? ''), String(fd.get('sexo') ?? ''));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Dados salvos.')}`);
}
