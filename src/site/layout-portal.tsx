import type { ReactNode } from 'react';
import type { Contexto } from '@/src/autorizacao/permissoes';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { obterPool } from '@/src/nucleo/pool';
import { EstruturaAdmin, type ItemMenuAdmin } from './admin/estrutura-admin';
import { LayoutAdmin } from './admin/layout-admin';
import type { ChaveIcone } from './areas';
import { atalhosDaConta } from './atalhos_portal';
import { BuscaFaq } from './busca-faq';

/**
 * Portal com a mesma estrutura do Painel administrativo. O Gestor do sistema mantém o menu dele.
 * O menu é só navegação: cada página continua conferindo a permissão no servidor.
 */
export async function LayoutPortal({ ctx, permissoes, termo, children }: { ctx: Contexto; permissoes: ReadonlySet<string>; termo?: string; children: ReactNode }) {
  if (permissoes.has('sistema.configurar')) return <LayoutAdmin ctx={ctx}>{children}</LayoutAdmin>;
  const [atalhos, nome] = await Promise.all([atalhosDaConta(obterPool(), permissoes), nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId)]);
  const itens: ItemMenuAdmin[] = [
    { id: 'inicio', rotulo: 'Início', href: '/portal', icone: 'casa' },
    ...atalhos.map((a) => ({ id: a.href, rotulo: a.titulo, href: a.href, icone: a.icone as ChaveIcone })),
  ];
  return (
    <EstruturaAdmin departamento="Portal" rotuloMenu="Menu do portal" inicio="/portal" itens={itens} nomeUsuario={nome ?? ''} busca={<BuscaFaq termo={termo} />}>
      {children}
    </EstruturaAdmin>
  );
}
