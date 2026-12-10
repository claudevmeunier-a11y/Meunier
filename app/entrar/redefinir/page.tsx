import { FormularioRedefinir } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nova senha · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <>
        <h1>Link inválido</h1>
        <p>Solicite um novo link em <a href="/entrar/esqueci">Esqueci minha senha</a>.</p>
      </>
    );
  }
  return (
    <>
      <h1>Criar nova senha</h1>
      <FormularioRedefinir token={token} />
    </>
  );
}
