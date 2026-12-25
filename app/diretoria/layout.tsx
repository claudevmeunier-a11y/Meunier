import type { ReactNode } from 'react';
import { sessaoBase } from '@/src/site/sessao';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';

/**
 * Telas da Diretoria. O mapa de gestão é a tela inteira: sem menu lateral, para a associação
 * inteira caber sem disputar espaço com a navegação. O cabeçalho padrão continua, com a
 * logomarca e a conta, como em toda tela logada (regra 18).
 */
export default async function DiretoriaLayout({ children }: { children: ReactNode }) {
  const sessao = await sessaoBase();
  if (!sessao) return children;
  return <LayoutAdmin ctx={sessao.ctx} semLateral>{children}</LayoutAdmin>;
}
