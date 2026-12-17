'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sairAcao } from './acoes-sessao';
import { BotaoTema } from './botao-tema';
import { Icone } from './icones';

const SVG = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

type Item = { href: string; rotulo: string; icone: React.ReactNode };

/** Menu do Food Truck, mostrado na barra de baixo enquanto o prestador está na área do Food Truck. */
const ITENS_FOOD_TRUCK: Item[] = [
  { href: '/?publica=1', rotulo: 'Início', icone: SVG(<path d="M3 11l9-7 9 7v9H3z" />) },
  { href: '/portal/food-truck', rotulo: 'Agenda', icone: SVG(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></>) },
];

/** Menu do Restaurante, mostrado na barra de baixo enquanto o responsável pelo restaurante está na área do Restaurante. */
const ITENS_RESTAURANTE: Item[] = [
  { href: '/portal/restaurante', rotulo: 'Início', icone: SVG(<path d="M3 11l9-7 9 7v9H3z" />) },
  { href: '/portal/restaurante/novo', rotulo: 'Novo evento', icone: SVG(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M12 12v5M9.5 14.5h5" /></>) },
  { href: '/portal/restaurante/historico', rotulo: 'Histórico', icone: SVG(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>) },
  { href: '/portal/restaurante/ficha', rotulo: 'Minha ficha', icone: SVG(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M14 10h4M14 14h3" /></>) },
];

/** Barra fixa no rodapé, só para quem está logado. Fora das áreas de serviço: Início, Meu perfil e Sair (no Food Truck e no Restaurante, o menu da área substitui o Início). */
export function BarraInferior() {
  const caminho = usePathname() ?? '';
  const itensArea = caminho.startsWith('/portal/food-truck')
    ? ITENS_FOOD_TRUCK
    : caminho.startsWith('/portal/restaurante')
      ? ITENS_RESTAURANTE
      : null;
  return (
    <nav className={itensArea ? 'barra-inferior barra-inferior-ft' : 'barra-inferior'} aria-label="Navegação rápida">
      {itensArea ? (
        itensArea.map((item) => (
          <Link key={item.href} href={item.href} className="barra-inferior-item" aria-current={caminho === item.href ? 'page' : undefined}>
            <span className="barra-inferior-icone">{item.icone}</span>
            <span>{item.rotulo}</span>
          </Link>
        ))
      ) : (
        <Link href="/portal" className="barra-inferior-item">
          <span className="barra-inferior-icone"><Icone chave="casa" /></span>
          <span>Início</span>
        </Link>
      )}
      <Link href="/meu-perfil" className="barra-inferior-item">
        <span className="barra-inferior-icone"><Icone chave="ajustes" /></span>
        <span>{itensArea === ITENS_FOOD_TRUCK ? 'Meu cadastro' : 'Meu perfil'}</span>
      </Link>
      <BotaoTema className="botao-tema barra-inferior-item barra-inferior-botao" comRotulo />
      <form action={sairAcao}>
        <button type="submit" className="barra-inferior-item barra-inferior-botao">
          <span className="barra-inferior-icone"><Icone chave="cadeado" /></span>
          <span>Sair</span>
        </button>
      </form>
    </nav>
  );
}
