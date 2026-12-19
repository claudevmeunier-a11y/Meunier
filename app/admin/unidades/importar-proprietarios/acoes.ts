'use server';
import { confirmarProprietarios, previaProprietarios, type LinhaProprietario } from '@/src/cadastro/proprietarios';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';

export type EstadoProprietarios = {
  erro?: string;
  csv?: string;
  total?: number;
  validas?: number;
  lancamentos?: number;
  pendencias?: LinhaProprietario[];
  resultado?: { lancados: number; pessoas: number; ignoradas: number };
};

async function lerTexto(fd: FormData): Promise<string> {
  const arquivo = fd.get('arquivo');
  if (arquivo instanceof File && arquivo.size > 0) return arquivo.text();
  return String(fd.get('texto') ?? '');
}

export async function analisarProprietariosAcao(_anterior: EstadoProprietarios, fd: FormData): Promise<EstadoProprietarios> {
  const { ctx } = await exigirAdministracao();
  try {
    const texto = await lerTexto(fd);
    const r = await previaProprietarios(obterPool(), ctx, texto);
    if (r.erroGeral) return { erro: r.erroGeral };
    return {
      csv: texto,
      total: r.linhas.length,
      validas: r.linhas.filter((l) => l.situacao === 'ok').length,
      lancamentos: r.lancamentos,
      // Na prévia aparecem só as linhas com erro ou aviso; as demais entram como estão.
      pendencias: r.linhas.filter((l) => l.erros.length || l.avisos.length),
    };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Falha ao analisar o arquivo.' };
  }
}

export async function confirmarProprietariosAcao(_anterior: EstadoProprietarios, fd: FormData): Promise<EstadoProprietarios> {
  const { ctx } = await exigirAdministracao();
  try {
    return { resultado: await confirmarProprietarios(obterPool(), ctx, String(fd.get('csv') ?? '')) };
  } catch (erro) {
    return { erro: erro instanceof Error ? erro.message : 'Falha ao importar.' };
  }
}
