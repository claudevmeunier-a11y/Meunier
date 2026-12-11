import { carregarSite } from '@/src/site/fonte';

export const metadata = { title: 'Contato · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  const digitos = site.contato.telefone.replace(/\D/g, '');
  const whatsapp = digitos.length >= 10 ? `https://wa.me/55${digitos}` : null;
  return (
    <>
      <h1>Contato</h1>
      <dl>
        <dt>Telefone</dt>
        <dd>
          {digitos.length >= 10 ? <a href={`tel:+55${digitos}`}>{site.contato.telefone}</a> : site.contato.telefone}
        </dd>
        <dt>E-mail</dt>
        <dd><a href={`mailto:${site.contato.email}`}>{site.contato.email}</a></dd>
        <dt>Horário de atendimento</dt>
        <dd>{site.contato.horario}</dd>
      </dl>
      {whatsapp && (
        <p>
          <a className="botao" href={whatsapp} target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a>
        </p>
      )}
    </>
  );
}
