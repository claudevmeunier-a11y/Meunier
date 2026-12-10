import Link from 'next/link';
import { CONTEUDO } from './conteudo';
import { MENU } from './menu';

export function AvisoProvisorio() {
  if (!CONTEUDO.provisorio) return null;
  return (
    <p className="aviso" role="note">
      Conteúdo provisório. Os textos e dados marcados com [ ] serão substituídos pelo conteúdo oficial.
    </p>
  );
}

export function Cabecalho() {
  return (
    <header className="cabecalho">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      <div className="topo">
        <Link href="/" className="marca" aria-label="Página inicial">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/golden-park-ecolazer.png" alt="Golden Park Ecolazer Residence" width={136} height={94} />
        </Link>
      </div>
      <nav aria-label="Principal">
        <ul className="menu">
          {MENU.map((item) => (
            <li key={item.href}>
              <Link href={item.href}>{item.rotulo}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export function Rodape() {
  return (
    <footer className="rodape">
      <p>{CONTEUDO.nomeOficial} · {CONTEUDO.localidade}</p>
      <p>© Golden Park Ecolazer Residence</p>
    </footer>
  );
}
