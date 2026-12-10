'use server';
import { anexarDocumentoMudanca, solicitarAutorizacaoMudanca } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';

export type EstadoMudanca = { erro?: string; protocolo?: string; email?: string };

export async function solicitarMudancaAcao(_anterior: EstadoMudanca, fd: FormData): Promise<EstadoMudanca> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Serviço indisponível no momento.' };
  try {
    const protocolo = await solicitarAutorizacaoMudanca(obterPool(), organizacaoId, {
      nome: String(fd.get('nome') ?? ''),
      email: String(fd.get('email') ?? ''),
      telefone: String(fd.get('telefone') ?? ''),
      unidade: String(fd.get('unidade') ?? ''),
      dataPrevista: String(fd.get('dataPrevista') ?? ''),
    });
    return { protocolo, email: String(fd.get('email') ?? '') };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível enviar.' };
  }
}

export type EstadoDocumento = { erro?: string; ok?: string };

export async function anexarDocumentoAcao(_anterior: EstadoDocumento, fd: FormData): Promise<EstadoDocumento> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId) return { erro: 'Serviço indisponível no momento.' };
  const arquivo = fd.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: 'Escolha um arquivo.' };
  try {
    await anexarDocumentoMudanca(obterPool(), organizacaoId, {
      protocolo: String(fd.get('protocolo') ?? ''),
      email: String(fd.get('email') ?? ''),
      tipo: String(fd.get('tipo') ?? ''),
      nome: arquivo.name,
      dados: Buffer.from(await arquivo.arrayBuffer()),
    });
    return { ok: 'Documento recebido. A administração vai analisar.' };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível anexar o documento.' };
  }
}
