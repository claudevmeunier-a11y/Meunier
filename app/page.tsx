import { AvisoProvisorio } from '@/src/site/componentes';
import { carregarSite } from '@/src/site/fonte';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <section className="hero" aria-labelledby="titulo" style={{ backgroundImage: "url('/marca/hero-represa.jpg')" }}>
        <div className="hero-conteudo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/golden-park-ecolazer.png" alt="Golden Park Ecolazer Residence" className="hero-logo" width={200} height={138} />
          <h1 id="titulo" className="hero-titulo">Natureza, lazer e qualidade de vida.</h1>
          <p className="hero-texto">{site.apresentacao.texto}</p>
          <p className="hero-acoes">
            <a className="botao" href="/localizacao">Como chegar</a>
            <a className="botao botao-secundario" href="/contato">Falar com a administração</a>
          </p>
        </div>
      </section>
      <section aria-labelledby="atalhos">
        <h2 id="atalhos">Acesso rápido</h2>
        <div className="cartoes">
          <a className="cartao" href="/localizacao">Localização</a>
          <a className="cartao" href="/contato">Contato</a>
        </div>
      </section>
    </>
  );
}
