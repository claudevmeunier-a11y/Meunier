import { AvisoProvisorio } from '@/src/site/componentes';
import { carregarSite } from '@/src/site/fonte';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Localização · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <h1>Localização</h1>
      <p>{CONTEUDO.localidade}</p>
      <p>{site.endereco.texto}</p>
      <p>
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.endereco.texto)}`} target="_blank" rel="noopener noreferrer">
          Abrir no Google Maps
        </a>
      </p>
      <iframe
        title="Mapa: localização do Golden Park Ecolazer Residence"
        src={`https://www.google.com/maps?q=${encodeURIComponent(site.endereco.texto)}&output=embed`}
        width="100%"
        height="400"
        style={{ border: 0, borderRadius: 12 }}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </>
  );
}
