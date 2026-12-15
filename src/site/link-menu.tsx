'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** Item do menu público que se marca como página ativa (aria-current), sem mudar os itens do menu. */
export function LinkMenu({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const caminho = usePathname() ?? '';
  const ativo = href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`);
  return <Link href={href} className={className} aria-current={ativo ? 'page' : undefined}>{children}</Link>;
}
