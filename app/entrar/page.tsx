import { FormularioEntrada } from './formulario';
import { destinoSeguro } from '@/src/site/destino';

export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ destino?: string; redefinida?: string; senha?: string }> }) {
  const { destino, redefinida, senha } = await searchParams;
  return (
    <>
      <h1>Entrar</h1>
      <p>Acesso para moradores e para a administração do site.</p>
      {redefinida && <p role="status">Senha alterada. Entre com a nova senha.</p>}
      {senha === 'nova' && <p role="status">Senha criada. Entre com a nova senha.</p>}
      <FormularioEntrada destino={destinoSeguro(destino)} />
      <p><a href="/entrar/esqueci">Esqueci minha senha</a></p>
    </>
  );
}
