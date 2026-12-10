import { FormularioEntrada } from './formulario';
import { destinoSeguro } from '@/src/site/destino';

export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ destino?: string }> }) {
  const { destino } = await searchParams;
  return (
    <>
      <h1>Entrar</h1>
      <p>Acesso para moradores e para a administração do site.</p>
      <FormularioEntrada destino={destinoSeguro(destino)} />
    </>
  );
}
