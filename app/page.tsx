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
          <h1 id="titulo" className="hero-titulo">Onde a natureza é uma extensão da sua casa.</h1>
          <div className="hero-ornamento" aria-hidden="true"><span>❦</span></div>
          <p className="hero-acoes">
            <a className="botao" href="/localizacao">Como chegar</a>
            <a className="botao botao-secundario" href="/contato">Falar com a administração</a>
          </p>
        </div>
      </section>
    </>
  );
}
