import Link from 'next/link';
import { Icone } from './icones';

/** Barra fixa no rodapé do celular/computador, só para quem está logado. Hoje tem só o Início. */
export function BarraInferior() {
  return (
    <nav className="barra-inferior" aria-label="Navegação rápida">
      <Link href="/portal" className="barra-inferior-item">
        <span className="barra-inferior-icone"><Icone chave="casa" /></span>
        <span>Início</span>
      </Link>
    </nav>
  );
}
