import type { ReactNode } from 'react';

export const ICONE_RESTAURANTE = {
  viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
};

export function MenuRestaurante({ ativo }: { ativo: 'inicio' | 'novo' | 'ficha' | 'historico' }) {
  const svg = (d: ReactNode) => <svg {...ICONE_RESTAURANTE}>{d}</svg>;
  const itens = [
    { id: 'inicio', href: '/portal/restaurante', rotulo: 'Início', icone: svg(<path d="M3 11l9-7 9 7v9H3z" />) },
    { id: 'novo', href: '/portal/restaurante/novo', rotulo: 'Novo evento', icone: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M12 12v5M9.5 14.5h5" /></>) },
    { id: 'ficha', href: '/portal/restaurante/ficha', rotulo: 'Minha ficha', icone: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M14 10h4M14 14h3" /></>) },
    { id: 'historico', href: '/portal/restaurante/historico', rotulo: 'Histórico', icone: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>) },
    { id: 'agenda', href: '/portal/eventos', rotulo: 'Agenda', icone: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></>) },
  ] as const;
  return (
    <nav aria-label="Menu do Restaurante" className="food-menu">
      {itens.map((i) => (
        <a key={i.id} href={i.href} className={i.id === ativo ? 'food-menu-item food-menu-ativo' : 'food-menu-item'} aria-current={i.id === ativo ? 'page' : undefined}>
          {i.icone}
          <span>{i.rotulo}</span>
        </a>
      ))}
    </nav>
  );
}
