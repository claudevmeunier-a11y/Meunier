import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { FormularioNovaSenha } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Criar nova senha · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  if (!(await sessaoBase())) redirect('/entrar');
  return (
    <>
      <h1>Crie sua senha</h1>
      <p>Sua senha temporária precisa ser trocada agora. Depois você entra com a nova senha.</p>
      <FormularioNovaSenha />
    </>
  );
}
