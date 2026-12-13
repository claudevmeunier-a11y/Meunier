import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reservas · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/reservas');
  return (
    <div className="perfis-tela portal-tela">
      <h1>Reservas</h1>
      <p>Esta área está em preparação.</p>
    </div>
  );
}
