'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelarVisitaDaAdministracao, marcarFaltaDaAdministracao } from '@/src/servicos/food_truck_automacao';
import { excluirEventoAgenda, AGENDA_ASSOCIACAO_ID } from '@/src/servicos/agenda_google';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/food-truck';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function cancelarVisitaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  let aviso = 'Visita cancelada e vaga liberada.';
  try {
    const { eventoId } = await cancelarVisitaDaAdministracao(obterPool(), ctx, String(fd.get('id') ?? ''), new Date(), async () => {});
    if (eventoId) {
      try {
        await excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId });
      } catch {
        aviso = 'Visita cancelada, mas o evento na agenda precisa ser removido manualmente.';
      }
    }
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', aviso);
}

export async function marcarFaltaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await marcarFaltaDaAdministracao(obterPool(), ctx, String(fd.get('id') ?? ''), new Date(), async () => {});
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Falta registrada.');
}
