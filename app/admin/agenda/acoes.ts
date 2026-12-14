'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { cancelarCompromisso, criarCompromisso, editarCompromisso, type DadosCompromisso } from '@/src/painel/agenda';
import { dataValida } from '@/src/painel/datas';

function dados(fd: FormData): DadosCompromisso {
  const t = (k: string) => String(fd.get(k) ?? '');
  return { titulo: t('titulo'), tipo: t('tipo'), data: t('data'), horaInicio: t('horaInicio'), horaFim: t('horaFim'), local: t('local'), responsavel: t('responsavel'), descricao: t('descricao'), calendario: t('calendario') };
}

/** Volta para a agenda preservando modo e data. Só aceita valores conhecidos. */
function voltar(fd: FormData, extra: Record<string, string>): never {
  const modo = ['dia', 'semana', 'mes', 'lista'].includes(String(fd.get('modo'))) ? String(fd.get('modo')) : 'semana';
  const data = dataValida(String(fd.get('data') ?? '')) ?? '';
  redirect(`/admin/agenda?${new URLSearchParams({ modo, ...(data ? { data } : {}), ...extra })}`);
}

async function executar(fd: FormData, f: () => Promise<void>, ok: string, emErro: Record<string, string> = {}): Promise<never> {
  try {
    await f();
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) voltar(fd, { ...emErro, erro: erro.message });
    throw erro;
  }
  revalidatePath('/admin', 'layout');
  voltar(fd, { ok });
}

export async function criarCompromissoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(fd, async () => { await criarCompromisso(obterPool(), ctx, dados(fd)); }, 'Compromisso criado.', { novo: '1' });
}

export async function editarCompromissoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  await executar(fd, () => editarCompromisso(obterPool(), ctx, id, dados(fd)), 'Compromisso atualizado.', { evento: id });
}

export async function cancelarCompromissoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  await executar(fd, () => cancelarCompromisso(obterPool(), ctx, id, String(fd.get('motivo') ?? '')), 'Compromisso cancelado.', { evento: id });
}
