import { carregarSite } from '@/src/site/fonte';
import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';

export const metadata = { title: 'Contato · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

const ICONE_TELEFONE = (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>
);
const ICONE_EMAIL = (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
);
const ICONE_HORARIO = (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);

export default async function Pagina() {
  const site = await carregarSite();
  const digitos = site.contato.telefone.replace(/\D/g, '');
  const whatsapp = digitos.length >= 10 ? `https://wa.me/55${digitos}` : null;
  return (
    <>
      <CabecalhoPagina titulo="Fale conosco" subtitulo="Estamos à disposição para atendê-lo." />
      <div className="contato-blocos">
        <section className="contato-bloco">
          <span className="contato-icone">{ICONE_TELEFONE}</span>
          <h2>Telefone</h2>
          <p>{digitos.length >= 10 ? <a href={`tel:+55${digitos}`}>{site.contato.telefone}</a> : site.contato.telefone}</p>
        </section>
        <section className="contato-bloco">
          <span className="contato-icone">{ICONE_EMAIL}</span>
          <h2>E-mail</h2>
          <p><a href={`mailto:${site.contato.email}`}>{site.contato.email}</a></p>
        </section>
        <section className="contato-bloco">
          <span className="contato-icone">{ICONE_HORARIO}</span>
          <h2>Horário de atendimento</h2>
          <p>{site.contato.horario}</p>
        </section>
      </div>
      {whatsapp && (
        <p className="contato-acao">
          <a className="botao botao-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">Falar pelo WhatsApp</a>
        </p>
      )}
    </>
  );
}
