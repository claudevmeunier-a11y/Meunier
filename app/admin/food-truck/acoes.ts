'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelarVisitaDaAdministracao, marcarFaltaDaAdministracao, registrarPresencaAdmin, type Envio } from '@/src/servicos/food_truck_automacao';
import { excluirEventoAgenda, AGENDA_ASSOCIACAO_ID } from '@/src/servicos/agenda_google';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { destinoSeguro } from '@/src/site/admin/destino_food_truck';

const CAMINHO = '/admin/food-truck';

function voltar(tipo: 'ok' | 'erro', msg: string, retorno?: unknown): never {
  const destino = destinoSeguro(retorno);
  redirect(`${destino}${destino.includes('?') ? '&' : '?'}${tipo}=${encodeURIComponent(msg)}`);
}

/** Envia os avisos por e-mail. A falha de envio não desfaz a ação, mas é informada na tela. */
function canalEmail(): { enviar: Envio; falhou: () => boolean } {
  let falha = false;
  return {
    enviar: async (a) => { try { await enviarEmail(a); } catch { falha = true; } },
    falhou: () => falha,
  };
}

export async function cancelarVisitaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const email = canalEmail();
  let aviso = 'Visita cancelada e vaga liberada.';
  try {
    const { eventoId } = await cancelarVisitaDaAdministracao(obterPool(), ctx, String(fd.get('id') ?? ''), new Date(), email.enviar);
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail);
    if (eventoId) {
      try {
        await excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId });
      } catch {
        aviso = 'Visita cancelada, mas o evento na agenda precisa ser removido manualmente.';
      }
    }
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message, fd.get('retorno'));
    throw erro;
  }
  if (email.falhou()) aviso += ' O e-mail para o próximo da fila não pôde ser enviado.';
  revalidatePath(CAMINHO);
  voltar('ok', aviso, fd.get('retorno'));
}

export async function marcarFaltaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const email = canalEmail();
  let aviso = 'Falta registrada.';
  try {
    const r = await marcarFaltaDaAdministracao(obterPool(), ctx, String(fd.get('id') ?? ''), new Date(), email.enviar);
    if (r.visitasCanceladas > 0) aviso += ` Visitas canceladas no período bloqueado: ${r.visitasCanceladas}.`;
    let falhaAgenda = false;
    for (const eventoId of r.eventosParaRemover) {
      try { await excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId }); } catch { falhaAgenda = true; }
    }
    if (falhaAgenda) aviso += ' Há evento na agenda que precisa ser removido manualmente.';
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message, fd.get('retorno'));
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', `${aviso} ${email.falhou() ? 'Algum aviso por e-mail não pôde ser enviado.' : 'O fornecedor foi avisado por e-mail.'}`, fd.get('retorno'));
}

export async function registrarPresencaAdminAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await registrarPresencaAdmin(obterPool(), ctx, String(fd.get('id') ?? ''), new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message, fd.get('retorno'));
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Presença registrada.', fd.get('retorno'));
}
