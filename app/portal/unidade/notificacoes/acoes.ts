'use server';
import { redirect } from 'next/navigation';
import { marcarNotificacoesLidas, notificacoesDoPortal } from '@/src/cadastro/portal_unidade';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export async function marcarTodasLidasAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const avisos = await notificacoesDoPortal(pool, ctx);
  await marcarNotificacoesLidas(pool, ctx, avisos.map((a) => a.chave).filter(Boolean));
  redirect('/portal/unidade/notificacoes');
}
