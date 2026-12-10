import { FormularioEntrada } from './formulario';

export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <h1>Entrar</h1>
      <p>Acesso restrito à administração do site.</p>
      <FormularioEntrada />
    </>
  );
}
