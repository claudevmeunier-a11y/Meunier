'use server';
import { redirect } from 'next/navigation';
import { incluirNaAgenda, retirarDaAgenda, visitaComPendencia, visitaSemPendencia } from '@/src/obras/agenda';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

async function executar(ok: string, feito: () => Promise<unknown>): Promise<never> {
  let destino = `/admin/projetos/agenda?ok=${encodeURIComponent(ok)}`;
  try {
    await feito();
  } catch (erro) {
    destino = `/admin/projetos/agenda?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao registrar.')}`;
  }
  redirect(destino);
}

const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '');

export async function semPendenciaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar('Visita registrada sem pendência.', () => visitaSemPendencia(obterPool(), ctx, texto(fd, 'unidadeId'), hojeSaoPaulo()));
}

export async function comPendenciaAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar('Visita registrada com orientação verbal.', async () => {
    const f = fd.get('anexo');
    const anexo = f instanceof File && f.size > 0 ? { nome: f.name, dados: Buffer.from(await f.arrayBuffer()) } : undefined;
    await visitaComPendencia(obterPool(), ctx, { unidadeId: texto(fd, 'unidadeId'), codigo: texto(fd, 'codigo'), descricao: texto(fd, 'descricao'), anexo }, hojeSaoPaulo());
  });
}

export async function incluirAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar('Incluído na agenda.', () => incluirNaAgenda(obterPool(), ctx,
    { unidadeId: texto(fd, 'unidadeId'), tipo: texto(fd, 'tipo'), data: texto(fd, 'data') }, hojeSaoPaulo()));
}

export async function retirarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar('Retirado da agenda.', () => retirarDaAgenda(obterPool(), ctx, texto(fd, 'unidadeId')));
}
