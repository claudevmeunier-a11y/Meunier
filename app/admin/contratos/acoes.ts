'use server';
import { redirect } from 'next/navigation';
import { cadastrarContrato } from '@/src/contratos/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/contratos?${tipo}=${encodeURIComponent(msg)}`);
}

export async function cadastrarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar('erro', 'Escolha o arquivo PDF do contrato.');
  try {
    const dados = Buffer.from(await (arquivo as File).arrayBuffer());
    await cadastrarContrato(obterPool(), ctx, {
      parte: String(fd.get('parte') ?? ''),
      objeto: String(fd.get('objeto') ?? ''),
      setor: String(fd.get('setor') ?? ''),
      inicio: String(fd.get('inicio') ?? ''),
      vencimento: String(fd.get('vencimento') ?? ''),
      nomeArquivo: (arquivo as File).name,
      dados,
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao cadastrar o contrato.');
  }
  voltar('ok', 'Contrato cadastrado.');
}
