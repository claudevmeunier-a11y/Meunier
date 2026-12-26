import { TIPOS_DOCUMENTO_OBRA, type ArquivoObra } from './processos';

/** Arquivo de um campo do formulário; null se nada foi escolhido. */
export async function lerArquivo(fd: FormData, campo: string, tipo: string): Promise<ArquivoObra | null> {
  const f = fd.get(campo);
  if (!(f instanceof File) || f.size === 0) return null;
  return { tipo: tipo in TIPOS_DOCUMENTO_OBRA ? tipo : 'outro', nome: f.name, dados: Buffer.from(await f.arrayBuffer()) };
}
