import type { ReactNode } from 'react';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from './sessao';
import { LayoutPortal } from './layout-portal';

/**
 * Layout de todas as telas logadas fora da Administração (portal do morador, Food Truck, Restaurante, Meu perfil):
 * menu lateral no padrão da Administração. Não há mais barra de rodapé.
 * Sem sessão, mostra só a página (cada página redireciona ao login no servidor).
 */
export async function LayoutConta({ children }: { children: ReactNode }) {
  const sessao = await sessaoBase();
  if (!sessao) return children;
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  return <LayoutPortal ctx={sessao.ctx} permissoes={permissoes}>{children}</LayoutPortal>;
}
