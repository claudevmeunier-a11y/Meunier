'use server';
import { redirect } from 'next/navigation';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { executarAcaoDoLink, lerTokenAcao } from '@/src/servicos/food_truck_link_email';
import { obterPool } from '@/src/nucleo/pool';
import { enviarEmail } from '@/src/seguranca/email';
import { excluirEventoAgenda, AGENDA_ASSOCIACAO_ID } from '@/src/servicos/agenda_google';
import { ErroValidacao } from '@/src/nucleo/erros';

/** Botão da página do link do e-mail: só aqui a visita é confirmada ou cancelada. */
export async function executarAcaoLinkAcao(fd: FormData): Promise<void> {
  const token = String(fd.get('token') ?? '');
  const base = `/visita-food-truck/${encodeURIComponent(token)}`;
  let destino: string;
  try {
    const r = await executarAcaoDoLink(obterPool(), token, async (a) => { try { await enviarEmail(a); } catch { /* sem canal */ } });
    const t = lerTokenAcao(token);
    if (r.acao === 'cancelar' && t) await tentarNotificacoesFoodTruck(obterPool(), t.organizacaoId, enviarEmail, r.visita.usuarioId);
    if (r.acao === 'cancelar' && r.visita.eventoId) {
      try { await excluirEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId: r.visita.eventoId }); } catch { /* a administração remove */ }
    }
    destino = `${base}?feito=${r.acao}`;
  } catch (erro) {
    destino = `${base}?erro=${encodeURIComponent(erro instanceof ErroValidacao ? erro.message : 'Não foi possível concluir. Confira o link enviado por e-mail e tente novamente.')}`;
  }
  redirect(destino);
}
