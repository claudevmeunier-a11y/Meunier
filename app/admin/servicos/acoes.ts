'use server';
import { redirect } from 'next/navigation';
import { decidirAutorizacaoMudanca, decidirComunicadoSaida } from '@/src/servicos/servico';
import { aceitarPreRequisito } from '@/src/servicos/pre_requisitos';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

function voltar(tipo: 'ok' | 'erro', msg: string): never {
  redirect(`/admin/servicos?${tipo}=${encodeURIComponent(msg)}`);
}

async function decidir(fd: FormData, f: (ctx: { organizacaoId: string; usuarioId: string }) => Promise<void>, ok: string): Promise<void> {
  const { ctx } = await exigirAdministracao();
  try {
    await f(ctx);
  } catch (erro) {
    voltar('erro', erro instanceof Error ? erro.message : 'Falha ao decidir.');
  }
  voltar('ok', ok);
}

export async function decidirSaidaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id'));
  const decisao = fd.get('decisao') === 'validado' ? 'validado' : 'recusado';
  const motivo = String(fd.get('motivo') ?? '');
  return decidir(fd, (ctx) => decidirComunicadoSaida(obterPool(), ctx, id, decisao, motivo), 'Decisão registrada.');
}

export async function aceitarPreRequisitoAcao(fd: FormData): Promise<void> {
  const unidadeId = String(fd.get('unidadeId'));
  const item = String(fd.get('item'));
  const realizadoEm = String(fd.get('realizadoEm'));
  return decidir(
    fd,
    (ctx) => aceitarPreRequisito(obterPool(), ctx, unidadeId, item, realizadoEm),
    'Pré-requisito aceito.',
  );
}

export async function decidirMudancaAcao(fd: FormData): Promise<void> {
  const id = String(fd.get('id'));
  const decisao = fd.get('decisao') === 'aprovada' ? 'aprovada' : 'recusada';
  const motivo = String(fd.get('motivo') ?? '');
  return decidir(fd, (ctx) => decidirAutorizacaoMudanca(obterPool(), ctx, id, decisao, motivo), 'Decisão registrada.');
}
