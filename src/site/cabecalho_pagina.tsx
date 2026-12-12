import Image from 'next/image';

/** Cabeçalho padrão das páginas operacionais: logomarca à esquerda, divisória dourada e título centralizado. */
export function CabecalhoPagina({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <header className="pagina-cabecalho">
      <Image src="/marca/golden-park-ecolazer.png" alt="Golden Park Ecolazer Residence" width={1506} height={1044} />
      <span className="pagina-cabecalho-divisoria" aria-hidden="true" />
      <div className="pagina-cabecalho-texto">
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
    </header>
  );
}
