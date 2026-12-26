'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { salvarRegulamento } from '@/src/servicos/regulamentos';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/configuracoes';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

export async function enviarRegulamentoAcao(fd: FormData): Promise<void> {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File)) voltar('erro', 'Escolha o arquivo das Regras de uso.');
  try {
    const bytes = Buffer.from(await (arquivo as File).arrayBuffer());
    await salvarRegulamento(obterPool(), sessao.ctx, { chave: String(fd.get('chave') ?? ''), arquivoNome: (arquivo as File).name, arquivo: bytes });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', fd.get('chave') === 'food_truck' ? 'Regras de uso enviadas. Os fornecedores precisam aceitar a nova versão para fazer novos agendamentos.' : 'Regras de uso enviadas.');
}
