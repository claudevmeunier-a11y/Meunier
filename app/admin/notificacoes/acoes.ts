'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { marcarLidasAdministracao, notificacoesAdministracao } from '@/src/painel/notificacoes';
import { hojeSaoPaulo } from '@/src/painel/datas';

/** Abre a notificação: marca como lida e vai ao registro. O destino vem do servidor, nunca do formulário. */
export async function abrirNotificacaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const chave = String(fd.get('chave') ?? '');
  const n = (await notificacoesAdministracao(obterPool(), ctx, hojeSaoPaulo())).find((x) => x.chave === chave);
  if (!n) redirect('/admin/notificacoes');
  await marcarLidasAdministracao(obterPool(), ctx, [chave]);
  revalidatePath('/admin', 'layout');
  redirect(n.href);
}

export async function marcarTodasLidasAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const todas = await notificacoesAdministracao(obterPool(), ctx, hojeSaoPaulo());
  await marcarLidasAdministracao(obterPool(), ctx, todas.filter((n) => !n.lida).map((n) => n.chave));
  revalidatePath('/admin', 'layout');
  redirect('/admin/notificacoes?ok=1');
}
