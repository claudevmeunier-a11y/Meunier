'use server';
import { redirect } from 'next/navigation';
import { cadastrarProjeto, confirmarExclusaoProjeto, pedirExclusaoProjeto } from '@/src/projetos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/projetos/cadastro?${tipo}=${encodeURIComponent(msg)}`);
}

export async function cadastrarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar('erro', 'Escolha o arquivo PDF do projeto.');
  try {
    await cadastrarProjeto(obterPool(), ctx, {
      nome: String(fd.get('nome') ?? ''),
      tipo: String(fd.get('tipo') ?? ''),
      data: String(fd.get('data') ?? ''),
      responsavel: String(fd.get('responsavel') ?? ''),
      nomeArquivo: (arquivo as File).name,
      dados: Buffer.from(await (arquivo as File).arrayBuffer()),
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao cadastrar o projeto.');
  }
  voltar('ok', 'Projeto cadastrado.');
}

export async function pedirExclusaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await pedirExclusaoProjeto(obterPool(), ctx, String(fd.get('id')), String(fd.get('motivo') ?? ''));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao pedir a exclusão.');
  }
  voltar('ok', 'Pedido de exclusão enviado à Diretoria.');
}

export async function confirmarExclusaoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await confirmarExclusaoProjeto(obterPool(), ctx, String(fd.get('id')));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao confirmar a exclusão.');
  }
  voltar('ok', 'Exclusão confirmada. O registro fica no histórico.');
}
