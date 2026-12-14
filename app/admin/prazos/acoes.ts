'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { definirPrazo } from '@/src/painel/prazos';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/prazos';

export async function salvarPrazoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const tipo = String(fd.get('tipo') ?? '');
  const texto = String(fd.get('dias') ?? '').trim();
  try {
    const dias = texto === '' ? null : Number(texto);
    if (dias !== null && !Number.isInteger(dias)) throw new ErroValidacao('Informe um número inteiro de dias.');
    await definirPrazo(obterPool(), ctx, tipo, dias);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath('/admin/painel');
  redirect(`${CAMINHO}?ok=${encodeURIComponent(texto === '' ? 'Prazo removido.' : 'Prazo salvo.')}`);
}
