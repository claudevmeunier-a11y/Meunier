import { AvisoProvisorio } from '@/src/site/componentes';
import { FormularioMudanca } from './formulario';

export const metadata = { title: 'Serviços online · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Serviços online</h1>
      <section aria-labelledby="mudanca">
        <h2 id="mudanca">Autorização de mudança</h2>
        <p>Para futuros moradores. O pedido é analisado pela administração; não há aprovação automática.</p>
        <FormularioMudanca />
      </section>
      <section aria-labelledby="saida">
        <h2 id="saida">Comunicado de saída</h2>
        <p>Para moradores. Disponível em breve.</p>
      </section>
    </>
  );
}
