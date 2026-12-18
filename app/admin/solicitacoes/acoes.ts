'use server';
import { redirect } from 'next/navigation';
import { responderOcorrencia } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/solicitacoes?${tipo}=${encodeURIComponent(msg)}#ocorrencias-moradores`);
}

/** Responde a uma ocorrência do morador (reclamação, sugestão ou pedido de serviço). */
export async function responderOcorrenciaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await responderOcorrencia(obterPool(), ctx, String(fd.get('id') ?? ''), String(fd.get('resposta') ?? ''));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível responder.');
  }
  voltar('ok', 'Resposta registrada.');
}
