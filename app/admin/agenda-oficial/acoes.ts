'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { definirCoresAgenda, TIPOS_COR } from '@/src/servicos/publicacao_agenda/cores';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/agenda-oficial';

export async function salvarCoresAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const novas = Object.fromEntries(TIPOS_COR.map((t) => [t, String(fd.get(t) ?? '')]));
  let n = 0;
  try {
    n = await definirCoresAgenda(obterPool(), ctx, novas);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent(n ? 'Cores salvas. Valem para as próximas publicações e atualizações de eventos.' : 'Nenhuma cor foi alterada.')}`);
}
