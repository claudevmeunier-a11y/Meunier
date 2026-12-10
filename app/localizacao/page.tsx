import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Localização · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Localização</h1>
      <p>{CONTEUDO.localidade}</p>
      <p>{CONTEUDO.endereco}</p>
    </>
  );
}
