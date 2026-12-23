'use server';
import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { dadosEventoDoFormulario, dadosFichaDoFormulario, salvarFichaRestaurante, salvarRascunhoEvento } from '@/src/servicos/restaurante';

const CAMINHO = '/portal/restaurante';

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroValidacao) return e.message;
  if (e instanceof ErroAutorizacao) return 'Sua conta não tem acesso ao cadastro do restaurante.';
  throw e;
}

export async function salvarFichaRestauranteAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/ficha`);
  try {
    await salvarFichaRestaurante(obterPool(), sessao.ctx, dadosFichaDoFormulario(fd));
  } catch (e) {
    redirect(`${CAMINHO}/ficha?editar=1&erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect(`${CAMINHO}/ficha?ok=${encodeURIComponent('Cadastro salvo.')}`);
}

export async function salvarEventoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect(`/entrar?destino=${CAMINHO}/novo`);
  try {
    await salvarRascunhoEvento(obterPool(), sessao.ctx, dadosEventoDoFormulario(fd));
  } catch (e) {
    redirect(`${CAMINHO}/novo?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Rascunho salvo. Ele ainda não está publicado.')}`);
}

import { cancelarEventoRestaurante, duplicarEventoRestaurante, publicarEventoRestaurante } from '@/src/servicos/restaurante';

async function executarEvento(fd: FormData, acao: (pool: ReturnType<typeof obterPool>, ctx: NonNullable<Awaited<ReturnType<typeof sessaoBase>>>['ctx'], id: string) => Promise<unknown>, destinoOk: string, mensagemOk: string, destinoEvento: string): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const id = String(fd.get('id') ?? '');
  try {
    await acao(obterPool(), sessao.ctx, id);
  } catch (e) {
    redirect(`${destinoEvento}?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect(`${destinoOk}?ok=${encodeURIComponent(mensagemOk)}`);
}

export async function publicarEventoAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executarEvento(fd, publicarEventoRestaurante, CAMINHO, 'Evento publicado na agenda.', `${CAMINHO}/evento/${id}`);
}

export async function cancelarEventoAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id') ?? '');
  await executarEvento(fd, cancelarEventoRestaurante, CAMINHO, 'Evento cancelado.', `${CAMINHO}/evento/${id}`);
}

export async function duplicarEventoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const id = String(fd.get('id') ?? '');
  let novo: string;
  try {
    novo = await duplicarEventoRestaurante(obterPool(), sessao.ctx, id);
  } catch (e) {
    redirect(`${CAMINHO}?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect(`${CAMINHO}/evento/${novo}?ok=${encodeURIComponent('Cópia criada como rascunho. Nada foi publicado.')}`);
}
