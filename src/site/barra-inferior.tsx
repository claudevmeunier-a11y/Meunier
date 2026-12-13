import Link from 'next/link';
import { sairAcao } from './acoes-sessao';
import { Icone } from './icones';

/** Barra fixa no rodapé, só para quem está logado: Início, Meu perfil e Sair (o cabeçalho some depois do login). */
export function BarraInferior({ biblioteca = false }: { biblioteca?: boolean }) {
  return (
    <nav className="barra-inferior" aria-label="Navegação rápida">
      <Link href="/portal" className="barra-inferior-item">
        <span className="barra-inferior-icone"><Icone chave="casa" /></span>
        <span>Início</span>
      </Link>
      {biblioteca && (
        <Link href="/portal/documentos" className="barra-inferior-item">
          <span className="barra-inferior-icone"><Icone chave="livro" /></span>
          <span>Biblioteca</span>
        </Link>
      )}
      <Link href="/meu-perfil" className="barra-inferior-item">
        <span className="barra-inferior-icone"><Icone chave="ajustes" /></span>
        <span>Meu perfil</span>
      </Link>
      <form action={sairAcao}>
        <button type="submit" className="barra-inferior-item barra-inferior-botao">
          <span className="barra-inferior-icone"><Icone chave="cadeado" /></span>
          <span>Sair</span>
        </button>
      </form>
    </nav>
  );
}
