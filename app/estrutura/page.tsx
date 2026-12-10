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
    </>
  );
}
