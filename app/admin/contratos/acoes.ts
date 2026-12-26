'use server';
import { redirect } from 'next/navigation';
import { vencimentoDoPdf } from '@/src/contratos/leitura';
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
  let mensagem = 'Contrato cadastrado.';
  try {
    const dados = Buffer.from(await (arquivo as File).arrayBuffer());
    const inicio = String(fd.get('inicio') ?? '');
    const informado = String(fd.get('vencimento') ?? '');
    const lido = await vencimentoDoPdf(dados, inicio);
    const br = (d: string) => d.split('-').reverse().join('/');
    if (!informado && !lido) throw new Error('Não consegui ler o vencimento no PDF. Informe a data e envie o arquivo novamente.');
    if (!informado) mensagem = `Contrato cadastrado. Vencimento lido do PDF: ${br(lido!)}. Confira no documento.`;
    else if (lido && lido !== informado) mensagem = `Contrato cadastrado com ${br(informado)}, mas o PDF indica ${br(lido)}. Confira.`;
    await cadastrarContrato(obterPool(), ctx, {
      parte: String(fd.get('parte') ?? ''),
      objeto: String(fd.get('objeto') ?? ''),
      setor: String(fd.get('setor') ?? ''),
      inicio,
      vencimento: informado || lido!,
      nomeArquivo: (arquivo as File).name,
      dados,
    });
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao cadastrar o contrato.');
  }
  voltar('ok', mensagem);
}
