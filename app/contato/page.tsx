import { carregarSite } from '@/src/site/fonte';
import { BotaoPublico, HorarioAtendimento, TituloCartao, TituloPublico } from '@/src/site/publico';

export const metadata = { title: 'Contato · Golden Park Ecolazer Residence' };

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const site = await carregarSite();
  // Mesmo número e direcionamento de antes: telefone institucional no wa.me.
  const digitos = site.contato.telefone.replace(/\D/g, '');
  const whatsapp = digitos.length >= 10 ? `https://wa.me/55${digitos}` : null;
  return (
    <div className="pub-pagina pub-viewport pub-contato">
      <TituloPublico titulo="Fale conosco" subtitulo="Estamos à disposição para atendê-lo." />
      <div className="contato-grade">
        <section className="pub-cartao" aria-labelledby="ct-whatsapp">
          <TituloCartao icone="whatsapp"><span id="ct-whatsapp">WhatsApp</span></TituloCartao>
          <p className="pub-texto">Entre em contato com nossa administração.</p>
          {whatsapp && <div className="pub-acao"><BotaoPublico href={whatsapp} icone="whatsapp" externo>Iniciar conversa</BotaoPublico></div>}
        </section>
        <section className="pub-cartao" aria-labelledby="ct-email">
          <TituloCartao icone="email"><span id="ct-email">E-mail</span></TituloCartao>
          <p className="pub-texto pub-email">{site.contato.email}</p>
          <div className="pub-acao"><BotaoPublico href={`mailto:${site.contato.email}`} icone="enviar">Enviar e-mail</BotaoPublico></div>
        </section>
        <section className="pub-cartao" aria-labelledby="ct-horario">
          <TituloCartao icone="relogio"><span id="ct-horario">Horário de atendimento</span></TituloCartao>
          <HorarioAtendimento texto={site.contato.horario} />
        </section>
      </div>
    </div>
  );
}
