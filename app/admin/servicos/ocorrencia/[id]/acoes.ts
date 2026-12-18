'use server';
import { redirect } from 'next/navigation';
import { responderOcorrencia } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

/** Responde à ocorrência do morador. */
export async function responderOcorrenciaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = String(fd.get('id') ?? '');
  const voltar = (tipo: 'ok' | 'erro', msg: string): never => redirect(`/admin/servicos/ocorrencia/${encodeURIComponent(id)}?${tipo}=${encodeURIComponent(msg)}`);
  try {
    await responderOcorrencia(obterPool(), ctx, id, String(fd.get('resposta') ?? ''));
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Não foi possível responder.');
  }
  voltar('ok', 'Resposta registrada.');
}
