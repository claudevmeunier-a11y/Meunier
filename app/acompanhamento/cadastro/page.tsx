import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { FormularioCodigo, FormularioConclusao } from './formulario';

export const metadata = { title: 'Criar conta · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <main>
      <CabecalhoPagina titulo="Criar conta de candidato" subtitulo="Use o e-mail do seu pedido de moradia." />
      <h2>1. Receber o código</h2>
      <FormularioCodigo />
      <h2>2. Criar a conta</h2>
      <FormularioConclusao />
    </main>
  );
}
