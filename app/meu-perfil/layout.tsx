import type { ReactNode } from 'react';
import { LayoutConta } from '@/src/site/layout-conta';

export default function MeuPerfilLayout({ children }: { children: ReactNode }) {
  return <LayoutConta>{children}</LayoutConta>;
}
