import { AvisoProvisorio } from '@/src/site/componentes';
import { carregarSite } from '@/src/site/fonte';

export const metadata = { title: 'Contato · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <h1>Contato</h1>
      <dl>
        <dt>Telefone</dt><dd>{site.contato.telefone}</dd>
        <dt>E-mail</dt><dd>{site.contato.email}</dd>
        <dt>Horário de atendimento</dt><dd>{site.contato.horario}</dd>
      </dl>
    </>
  );
}
