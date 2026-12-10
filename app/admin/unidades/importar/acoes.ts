'use server';
import { confirmarImportacao, previaImportacao, type LinhaImportacao } from '@/src/cadastro/importacao';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export type EstadoImportacao = {
  erro?: string;
  csv?: string;
  linhas?: Pick<LinhaImportacao, 'linha' | 'dados' | 'erros' | 'situacao'>[];
  resultado?: { importadas: number; ignoradas: number };
};

async function lerTexto(fd: FormData): Promise<string> {
  const arquivo = fd.get('arquivo');
  if (arquivo instanceof File && arquivo.size > 0) return arquivo.text();
  return String(fd.get('texto') ?? '');
}

export async function analisarAcao(_anterior: EstadoImportacao, fd: FormData): Promise<EstadoImportacao> {
  const { ctx } = await exigirAdministracao();
  try {
    const texto = await lerTexto(fd);
    const r = await previaImportacao(obterPool(), ctx, texto);
    if (r.erroGeral) return { erro: r.erroGeral };
    return { csv: texto, linhas: r.linhas };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Falha ao analisar o arquivo.' };
  }
}

export async function confirmarAcao(_anterior: EstadoImportacao, fd: FormData): Promise<EstadoImportacao> {
  const { ctx } = await exigirAdministracao();
  try {
    const resultado = await confirmarImportacao(obterPool(), ctx, String(fd.get('csv') ?? ''));
    return { resultado };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Falha ao importar.' };
  }
}
