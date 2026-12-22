'use server';
import { tentarNotificacoesFoodTruck } from '@/src/servicos/food_truck_notificacoes';
import { enviarEmail } from '@/src/seguranca/email';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { editarPessoa, novaSenhaTemporaria } from '@/src/identidade/gestao_usuarios';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const UUID = /^[0-9a-f-]{36}$/i;
export type EstadoSenha = { erro?: string; senha?: string };

export async function editarPessoaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('participacao') ?? '');
  if (!UUID.test(id)) redirect('/admin/usuarios');
  let erroMsg: string | null = null;
  try {
    await editarPessoa(obterPool(), ctx, id, { nome: String(fd.get('nome') ?? ''), email: String(fd.get('email') ?? '') });
    await tentarNotificacoesFoodTruck(obterPool(), ctx.organizacaoId, enviarEmail);
  } catch (erro) {
    if (!(erro instanceof ErroValidacao || erro instanceof ErroAutorizacao)) throw erro;
    erroMsg = erro.message;
  }
  revalidatePath('/admin/usuarios');
  const voltar = String(fd.get('voltar') ?? '');
  const destino = /^\/admin\/food-truck\/fornecedores\/[0-9a-f-]{36}$/i.test(voltar) ? voltar : `/admin/usuarios/${id}`;
  if (destino !== `/admin/usuarios/${id}`) revalidatePath(destino);
  redirect(`${destino}?${erroMsg ? `erro=${encodeURIComponent(erroMsg)}` : `ok=${encodeURIComponent('Dados atualizados.')}`}`);
}

export async function novaSenhaAcao(_anterior: EstadoSenha, fd: FormData): Promise<EstadoSenha> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('participacao') ?? '');
  try {
    if (!UUID.test(id)) throw new ErroValidacao('Pessoa inválida');
    return { senha: await novaSenhaTemporaria(obterPool(), ctx, id) };
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroAutorizacao) return { erro: erro.message };
    throw erro;
  }
}
