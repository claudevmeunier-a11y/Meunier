import { carregarSite } from '@/src/site/fonte';
import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';

export const metadata = { title: 'Localização · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  const endereco = site.endereco.texto;
  const telefoneDigitos = site.contato.telefone.replace(/\D/g, '');
  // Plus Code do portão principal: aponta o pino exato no mapa.
  const localMapa = '5HM2+75 Mirassol, São Paulo';
  const rota = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(localMapa)}`;

  return (
    <>
      <CabecalhoPagina titulo="Localização" subtitulo="Como chegar ao Golden Park Ecolazer Residence." />
      <div className="localizacao">
        <iframe
          title="Mapa: localização do Golden Park Ecolazer Residence"
          src={`https://www.google.com/maps?q=${encodeURIComponent(localMapa)}&output=embed`}
          width="100%"
          height="380"
          style={{ border: 0, borderRadius: 12, boxShadow: '0 4px 14px rgba(0,0,0,0.15)' }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
        <div className="cartao-local localizacao-info">
          <h2>Endereço</h2>
          <p>{endereco}</p>
          <h2>Atendimento</h2>
          <p>{site.contato.horario}</p>
          {telefoneDigitos.length >= 10 && (
            <>
              <h2>Telefone</h2>
              <p><a href={`tel:+55${telefoneDigitos}`}>{site.contato.telefone}</a></p>
            </>
          )}
          <p>
            <a className="botao" href={rota} target="_blank" rel="noopener noreferrer">Como chegar</a>
          </p>
        </div>
      </div>
    </>
  );
}
