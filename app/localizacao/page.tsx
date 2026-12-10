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
    </>
  );
}
