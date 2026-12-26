'use server';
import { redirect } from 'next/navigation';
import { agirNoProcessoObra } from '@/src/obras/processos';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export async function agirAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  let tipo = 'ok';
  let msg = 'Processo atualizado.';
  try {
    await agirNoProcessoObra(obterPool(), ctx, id, String(fd.get('acao') ?? ''), String(fd.get('mensagem') ?? ''));
  } catch (erro) {
    tipo = 'erro';
    msg = erro instanceof Error ? erro.message : 'Falha ao atualizar o processo.';
  }
  redirect(`/admin/projetos/processos/${encodeURIComponent(id)}?${tipo}=${encodeURIComponent(msg)}`);
}
