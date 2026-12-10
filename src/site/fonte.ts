import 'server-only';
import { conteudoPublicado, BLOCOS_CONTEUDO, type BlocoConteudo } from '../conteudo/servico';
import { mesclar, type Blocos } from '../conteudo/modelo';
import { obterPool } from '../nucleo/pool';
import { CONTEUDO } from './conteudo';

const PADRAO: Blocos = {
  apresentacao: { texto: CONTEUDO.apresentacao },
  contato: { ...CONTEUDO.contato },
  endereco: { texto: CONTEUDO.endereco },
  estrutura: { itens: CONTEUDO.estrutura.map((i) => ({ ...i })) },
  servicos: { itens: CONTEUDO.servicos.map((i) => ({ ...i })) },
  galeria: { itens: [] },
};

/**
 * Conteúdo exibido no site. Usa o conteúdo publicado no banco quando a organização
 * do site está configurada (MEUNIER_ORG_ID); caso contrário, usa o padrão.
 */
export async function carregarSite(): Promise<Blocos> {
  const organizacaoId = process.env.MEUNIER_ORG_ID;
  if (!organizacaoId || !process.env.DATABASE_URL) return PADRAO;
  const pool = obterPool();
  const publicado: Partial<Record<BlocoConteudo, Record<string, unknown>>> = {};
  for (const chave of BLOCOS_CONTEUDO) {
    const dados = await conteudoPublicado(pool, organizacaoId, chave);
    if (dados) publicado[chave] = dados;
  }
  return mesclar(PADRAO, publicado);
}
