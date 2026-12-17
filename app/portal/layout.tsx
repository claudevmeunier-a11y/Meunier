import type { ReactNode } from 'react';
import { LayoutConta } from '@/src/site/layout-conta';

/** Todas as telas do portal usam o menu lateral (padrão da Administração). */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return <LayoutConta>{children}</LayoutConta>;
}
