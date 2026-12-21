import { carregarSite } from '@/src/site/fonte';
import { linhasEndereco, urlComoChegar } from '@/src/site/localizacao';
import { BotaoPublico, HorarioAtendimento, TituloCartao, TituloPublico } from '@/src/site/publico';

export const metadata = { title: 'Localização · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  // Plus Code do portão principal: aponta o pino exato no mapa (coordenada inalterada).
  const localMapa = '5HM2+75 Mirassol, São Paulo';

  return (
    <div className="pub-pagina pub-viewport pub-localizacao">
      <TituloPublico titulo="Localização" />
      <div className="local-grade">
        <div className="local-mapa">
          <iframe
            title="Mapa: localização do Golden Park Ecolazer Residence"
            src={`https://www.google.com/maps?q=${encodeURIComponent(localMapa)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
        <section className="pub-cartao" aria-label="Endereço e horário de atendimento">
          <TituloCartao icone="local">Endereço</TituloCartao>
          <address className="pub-endereco">{linhasEndereco(site.endereco.texto).map((l) => <span key={l}>{l}</span>)}</address>
          <hr className="pub-divisoria" />
          <TituloCartao icone="relogio">Horário de atendimento</TituloCartao>
          <HorarioAtendimento texto={site.contato.horario} />
          <div className="pub-acao">
            <BotaoPublico href={urlComoChegar(localMapa)} icone="navegar" externo>Como chegar</BotaoPublico>
          </div>
        </section>
      </div>
    </div>
  );
}
