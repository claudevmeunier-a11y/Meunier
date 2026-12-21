import './food-truck-compacto.css';
import type { ReactNode } from 'react';
import { sessaoBase } from '@/src/site/sessao';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';

/**
 * Layout administrativo compartilhado para todas as telas de /admin.
 * Sem sessão, mostra só a página (cada página redireciona ao login no servidor).
 * O menu é só navegação: cada página continua conferindo a permissão no servidor.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const sessao = await sessaoBase();
  if (!sessao) return children;
  return <LayoutAdmin ctx={sessao.ctx}>{children}</LayoutAdmin>;
}
