'use server';
import { solicitarAutorizacaoMudanca } from '@/src/servicos/servico';
import { obterPool } from '@/src/nucleo/pool';

export type EstadoMudanca = { erro?: string; protocolo?: string };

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
    return { protocolo };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Não foi possível enviar.' };
  }
}
