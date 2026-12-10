'use server';
import { redirect } from 'next/navigation';
import { criarComunicado, publicarComunicado } from '@/src/comunicacao/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/comunicados?${tipo}=${encodeURIComponent(msg)}`);
}

export async function criarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await criarComunicado(obterPool(), ctx, { titulo: String(fd.get('titulo') ?? ''), corpo: String(fd.get('corpo') ?? '') });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao criar.');
  }
  voltar('ok', 'Rascunho criado. Peça para outra pessoa publicar.');
}

export async function publicarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await publicarComunicado(obterPool(), ctx, String(fd.get('id')));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao publicar.');
  }
  voltar('ok', 'Comunicado publicado.');
}
