import { AvisoProvisorio } from '@/src/site/componentes';
import { carregarSite } from '@/src/site/fonte';

export const metadata = { title: 'Nossa estrutura · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <h1>Nossa estrutura</h1>
      <div className="cartoes">
        {site.estrutura.itens.map((item) => (
          <article className="cartao" key={item.titulo}>
            <h2>{item.titulo}</h2>
            <p>{item.texto}</p>
          </article>
        ))}
      </div>
      {site.galeria.itens.length > 0 && (
        <section aria-labelledby="galeria">
          <h2 id="galeria">Fotos</h2>
          <div className="cartoes">
            {site.galeria.itens.map((f) => (
              <figure className="cartao" key={f.imagemId}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/imagens/${f.imagemId}`} alt={f.legenda || 'Foto do Golden Park'} style={{ width: '100%', height: 'auto', borderRadius: 8 }} />
                {f.legenda && <figcaption>{f.legenda}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
