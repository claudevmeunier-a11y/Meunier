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
    redirect(`${CAMINHO}/ficha?erro=${encodeURIComponent(mensagemDeErro(e))}`);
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
