'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cadastrarVeiculo, corrigirVeiculo } from '@/src/servicos/veiculos';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { ErroAutorizacao, ErroValidacao } from '@/src/nucleo/erros';

const CAMINHO = '/admin/veiculos';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`${CAMINHO}?${tipo}=${encodeURIComponent(msg)}`);
}

function dados(fd: FormData) {
  return {
    unidadeId: String(fd.get('unidadeId') ?? ''),
    placa: String(fd.get('placa') ?? ''),
    modelo: String(fd.get('modelo') ?? ''),
    cor: String(fd.get('cor') ?? ''),
  };
}

export async function cadastrarVeiculoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await cadastrarVeiculo(obterPool(), ctx, dados(fd));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Veículo cadastrado.');
}

export async function corrigirVeiculoAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await corrigirVeiculo(obterPool(), ctx, String(fd.get('id') ?? ''), dados(fd));
  } catch (erro) {
    if (erro instanceof ErroAutorizacao || erro instanceof ErroValidacao) voltar('erro', erro.message);
    throw erro;
  }
  revalidatePath(CAMINHO);
  voltar('ok', 'Veículo atualizado.');
}
