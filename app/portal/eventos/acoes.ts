'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cadastrarEvento } from '@/src/servicos/eventos_associacao';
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
