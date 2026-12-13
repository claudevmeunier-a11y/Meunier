import { lerMarca } from '../servicos/marca';
import { obterPool } from '../nucleo/pool';

/** Logomarca e cores atuais do site (ou null, se o gestor ainda não enviou). */
export async function marcaDoSite(): Promise<{ corPrincipal: string; corDestaque: string } | null> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId || !process.env.DATABASE_URL) return null;
  const marca = await lerMarca(obterPool(), organizacaoId);
  return marca ? { corPrincipal: marca.corPrincipal, corDestaque: marca.corDestaque } : null;
}
