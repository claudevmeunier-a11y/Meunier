'use server';
import { redirect } from 'next/navigation';
import { salvarLeituraPorPerfil } from '@/src/biblioteca/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export async function salvarLeituraAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const pares = fd.getAll('leitura').map(String).map((v) => {
    const [categoria, papelId] = v.split('|');
    return { categoria, papelId };
  });
  try {
    await salvarLeituraPorPerfil(obterPool(), ctx, pares);
  } catch (erro) {
    redirect(`/admin/biblioteca/leitura?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao salvar.')}`);
  }
  redirect('/admin/biblioteca/leitura?ok=' + encodeURIComponent('Leitura da biblioteca salva.'));
}
