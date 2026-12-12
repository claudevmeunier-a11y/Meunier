import { AvisoProvisorio } from '@/src/site/componentes';
import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { FormularioMudanca } from './formulario';

export const metadata = { title: 'Serviços online · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <CabecalhoPagina titulo="Serviços online" subtitulo="Solicite sua autorização de mudança e acompanhe o processo." />
      <section aria-labelledby="mudanca">
        <h2 id="mudanca">Autorização de mudança</h2>
        <p>Para futuros moradores. O pedido é analisado pela administração; não há aprovação automática.</p>
        <FormularioMudanca />
      </section>
    </>
  );
}
