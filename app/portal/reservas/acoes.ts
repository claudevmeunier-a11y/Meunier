'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelarReserva, solicitarReserva } from '@/src/reservas/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/portal/reservas';

function voltar(tipo: 'ok' | 'erro', msg: string, extra = ''): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}${extra}`);
}

export async function solicitarReservaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const espacoId = String(fd.get('espacoId') ?? '');
  const data = String(fd.get('data') ?? '');
  const extra = `&espaco=${encodeURIComponent(espacoId)}&dia=${encodeURIComponent(data)}`;
  try {
    await solicitarReserva(obterPool(), sessao.ctx, espacoId, data, Number(fd.get('hora')));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message, extra);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Pedido enviado. A administração vai aprovar.', extra);
}

export async function cancelarReservaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  try {
    await cancelarReserva(obterPool(), sessao.ctx, String(fd.get('id') ?? ''));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Reserva cancelada.');
}
