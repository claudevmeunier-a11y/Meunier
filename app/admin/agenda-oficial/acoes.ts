'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { definirCoresAgenda, TIPOS_COR } from '@/src/servicos/publicacao_agenda/cores';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { AGENDA_ASSOCIACAO_ID, alterarCorEventoAgenda, lerCredenciais, listarEventosAgenda, obterCorEventoAgenda, obterToken } from '@/src/servicos/agenda_google';
import { aplicarPadronizacao, classificarEvento, dadosParaClassificar } from '@/src/servicos/publicacao_agenda/padronizacao_cores';
import { reverterCorrecao } from '@/src/servicos/publicacao_agenda/correcao_cores';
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

/** Período considerado na padronização dos eventos existentes: dois anos para trás e dois para frente. */
export async function periodoPadronizacao(): Promise<{ de: string; ate: string }> {
  const hoje = new Date();
  const d = (anos: number) => new Date(Date.UTC(hoje.getUTCFullYear() + anos, hoje.getUTCMonth(), hoje.getUTCDate())).toISOString().slice(0, 10);
  return { de: d(-2), ate: d(2) };
}

export async function aplicarPadronizacaoAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const lote = `padronizacao-${new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14)}`;
  let msg: string;
  try {
    const { fornecedores, cores } = await dadosParaClassificar(pool, ctx);
    const token = await obterToken(lerCredenciais());
    const eventos = await listarEventosAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, ...(await periodoPadronizacao()) }, { token });
    const propostas = eventos.map((e) => classificarEvento(e, fornecedores, cores));
    const r = await aplicarPadronizacao(pool, ctx, AGENDA_ASSOCIACAO_ID, propostas, {
      obter: (id) => obterCorEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId: id }, { token }),
      alterar: (id, cor) => alterarCorEventoAgenda({ calendarId: AGENDA_ASSOCIACAO_ID, eventoId: id, colorId: cor }, { token }),
    }, lote);
    msg = `Padronização concluída: ${r.alterados} eventos alterados, ${r.jaCorretos} já estavam corretos, ${r.falhas} falhas.`;
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}#padronizar`);
    redirect(`${CAMINHO}?erro=${encodeURIComponent(`Não foi possível falar com o Google Agenda: ${(erro as Error).message}`)}#padronizar`);
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent(msg)}&lote=${lote}#padronizar`);
}

export async function desfazerPadronizacaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const lote = String(fd.get('lote') ?? '');
  if (!/^padronizacao-\d{14}$/.test(lote)) redirect(`${CAMINHO}?erro=${encodeURIComponent('Lote inválido.')}#padronizar`);
  const pool = obterPool();
  let msg: string;
  try {
    await dadosParaClassificar(pool, ctx); // exige sistema.configurar
    const token = await obterToken(lerCredenciais());
    const r = await reverterCorrecao(pool, ctx.organizacaoId, ctx.usuarioId, lote, {
      obter: (cal, id) => obterCorEventoAgenda({ calendarId: cal, eventoId: id }, { token }),
      alterar: (cal, id, cor) => alterarCorEventoAgenda({ calendarId: cal, eventoId: id, colorId: cor }, { token }),
    });
    msg = `Cores restauradas: ${r.revertidos} eventos. ${r.mantidos} mantidos (cor alterada depois), ${r.falhas} falhas.`;
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}#padronizar`);
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent(msg)}#padronizar`);
}
