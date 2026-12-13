'use server';
import { redirect } from 'next/navigation';
import { cadastrarPessoa, definirPapeis } from '@/src/identidade/gestao_usuarios';
import { desativarParticipante, excluirParticipante, reativarParticipante } from '@/src/identidade/participacoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export type EstadoCadastro = { erro?: string; senhaTemporaria?: string; email?: string };

export async function cadastrarAcao(_anterior: EstadoCadastro, fd: FormData): Promise<EstadoCadastro> {
  const { ctx } = await exigirAdministracao();
  const papeis = fd.getAll('papeis').map(String);
  try {
    const r = await cadastrarPessoa(obterPool(), ctx, {
      email: String(fd.get('email') ?? ''),
      nome: String(fd.get('nome') ?? ''),
      papeis,
    });
    return { senhaTemporaria: r.senhaTemporaria, email: String(fd.get('email') ?? '') };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Falha ao cadastrar.' };
  }
}

export async function papeisAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const papeis = fd.getAll('papeis').map(String);
  try {
    await definirPapeis(obterPool(), ctx, String(fd.get('participacao')), papeis);
  } catch (erro) {
    redirect(`/admin/usuarios?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao alterar.')}`);
  }
  redirect('/admin/usuarios');
}

export async function excluirAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await excluirParticipante(obterPool(), ctx, String(fd.get('participacao')));
  } catch (erro) {
    redirect(`/admin/usuarios?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao excluir.')}`);
  }
  redirect(`/admin/usuarios?ok=${encodeURIComponent('Acesso excluído.')}`);
}

export async function desativarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await desativarParticipante(obterPool(), ctx, String(fd.get('participacao')));
  } catch (erro) {
    redirect(`/admin/usuarios?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao desativar.')}`);
  }
  redirect('/admin/usuarios');
}

export async function reativarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await reativarParticipante(obterPool(), ctx, String(fd.get('participacao')));
  } catch (erro) {
    redirect(`/admin/usuarios?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao reativar.')}`);
  }
  redirect('/admin/usuarios');
}
