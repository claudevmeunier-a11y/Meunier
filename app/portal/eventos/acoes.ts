'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cadastrarEvento } from '@/src/servicos/eventos_associacao';
import { avaliarVisita, ErroAvaliacao } from '@/src/servicos/food_truck_avaliacoes';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/portal/eventos';

export async function cadastrarEventoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const data = String(fd.get('data') ?? '');
  try {
    await cadastrarEvento(obterPool(), sessao.ctx, {
      titulo: String(fd.get('titulo') ?? ''),
      tipo: String(fd.get('tipo') ?? ''),
      data,
      descricao: String(fd.get('descricao') ?? ''),
      agenda: String(fd.get('agenda') ?? 'associacao'),
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) {
      redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}&ano=${data.slice(0, 4)}`);
    }
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Evento cadastrado.')}&ano=${data.slice(0, 4)}`);
}

/**
 * O morador dá a nota de uma visita que já aconteceu.
 * Mandar de novo sobrescreve a nota anterior: quem errou a estrela corrige sem precisar da
 * Administração, e continua valendo uma avaliação por pessoa por visita.
 */
export async function avaliarVisitaAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  try {
    await avaliarVisita(obterPool(), sessao.ctx, {
      visitaId: String(fd.get('visita') ?? ''),
      nota: Number(fd.get('nota') ?? 0),
      comentario: String(fd.get('comentario') ?? ''),
      hoje: hojeSaoPaulo(),
    });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao || erro instanceof ErroAvaliacao) {
      redirect(`${CAMINHO}?erro=${encodeURIComponent(erro.message)}`);
    }
    throw erro;
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent('Avaliação registrada. Obrigado!')}`);
}
