'use server';
import { redirect } from 'next/navigation';
import { agirNaFiscalizacao, carregarManual, registrarOrientacao, type Anexo } from '@/src/obras/fiscalizacao';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

const BASE = '/admin/projetos/fiscalizacao';

async function anexoDe(fd: FormData): Promise<Anexo | undefined> {
  const f = fd.get('anexo');
  return f instanceof File && f.size > 0 ? { nome: f.name, dados: Buffer.from(await f.arrayBuffer()) } : undefined;
}

async function executar(caminho: string, ok: string, feito: () => Promise<unknown>): Promise<never> {
  let destino = `${caminho}?ok=${encodeURIComponent(ok)}`;
  try {
    await feito();
  } catch (erro) {
    destino = `${caminho}?erro=${encodeURIComponent(erro instanceof Error ? erro.message : 'Falha ao registrar.')}`;
  }
  redirect(destino);
}

const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '');

export async function orientarAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(BASE, 'Orientação registrada.', async () => registrarOrientacao(obterPool(), ctx, {
    unidadeId: texto(fd, 'unidadeId'), codigo: texto(fd, 'codigo'), descricao: texto(fd, 'descricao'), data: texto(fd, 'data'), anexo: await anexoDe(fd),
  }, hojeSaoPaulo()));
}

export async function manualAcao(): Promise<void> {
  const { ctx } = await exigirAdministracao();
  await executar(BASE, 'Manual de infrações carregado.', () => carregarManual(obterPool(), ctx));
}

export async function agirAcao(fd: FormData): Promise<void> {
  const { ctx } = await exigirAdministracao();
  const id = texto(fd, 'id');
  await executar(`${BASE}/${encodeURIComponent(id)}`, 'Registrado.', async () => agirNaFiscalizacao(obterPool(), ctx, id, {
    acao: texto(fd, 'acao'), mensagem: texto(fd, 'mensagem'), anexo: await anexoDe(fd),
    meio: texto(fd, 'meio'), data: texto(fd, 'data'), recebidoPor: texto(fd, 'recebidoPor'),
    taxa: texto(fd, 'taxa'), multiplicador: Number(fd.get('multiplicador')), reincidencia: fd.has('reincidencia'), assinada: fd.has('assinada'),
  }, hojeSaoPaulo()));
}
