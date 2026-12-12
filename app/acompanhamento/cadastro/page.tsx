import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { FormularioCodigo, FormularioConclusao } from './formulario';

export const metadata = { title: 'Criar conta · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <main>
      <CabecalhoPagina titulo="Criar conta de candidato" subtitulo="Use o e-mail do seu pedido de moradia." />
      <section className="secao" aria-labelledby="passo-1">
        <h2 id="passo-1">1. Receber o código</h2>
        <FormularioCodigo />
      </section>
      <section className="secao" aria-labelledby="passo-2">
        <h2 id="passo-2">2. Criar a conta</h2>
        <FormularioConclusao />
      </section>
    </main>
  );
}
