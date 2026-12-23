'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { alterarImagemEventoAgenda, cancelarCompromisso, criarCompromisso, editarCompromisso, LIMITE_IMAGEM_EVENTO, type DadosCompromisso } from '@/src/painel/agenda';
import { dataValida } from '@/src/painel/datas';

async function imagem(fd: FormData): Promise<Buffer | undefined> {
  const f = fd.get('imagem');
  if (!(f instanceof File) || !f.size) return undefined;
  if (f.size > LIMITE_IMAGEM_EVENTO) throw new ErroValidacao('A imagem deve ter até 2 MB.');
  return Buffer.from(await f.arrayBuffer());
}

async function dados(fd: FormData): Promise<DadosCompromisso> {
  const t = (k: string) => String(fd.get(k) ?? '');
  return { titulo: t('titulo'), tipo: t('tipo'), data: t('data'), horaInicio: t('horaInicio'), horaFim: t('horaFim'), local: t('local'), responsavel: t('responsavel'), descricao: t('descricao'), calendario: t('calendario'), visibilidade: t('visibilidade'), imagem: await imagem(fd), removerImagem: fd.get('removerImagem') === 'on' };
}

/** Volta para a agenda preservando modo e data. Só aceita valores conhecidos. */
function voltar(fd: FormData, extra: Record<string, string>): never {
  const modo = ['dia', 'semana', 'mes', 'lista'].includes(String(fd.get('modo'))) ? String(fd.get('modo')) : 'mes';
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
  await executar(fd, async () => { await criarCompromisso(obterPool(), ctx, await dados(fd)); }, 'Compromisso criado.', { novo: '1' });
}

export async function editarCompromissoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  await executar(fd, async () => editarCompromisso(obterPool(), ctx, id, await dados(fd)), 'Compromisso atualizado.', { evento: id });
}

export async function cancelarCompromissoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  await executar(fd, () => cancelarCompromisso(obterPool(), ctx, id, String(fd.get('motivo') ?? '')), 'Compromisso cancelado.', { evento: id });
}

export async function alterarImagemEventoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  await executar(fd, async () => alterarImagemEventoAgenda(obterPool(), ctx, id, await imagem(fd), fd.get('removerImagem') === 'on'), 'Imagem atualizada.', { evento: id });
}
