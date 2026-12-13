import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { listarProximosEventos } from '@/src/servicos/agenda_google';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda · Golden Park Ecolazer Residence' };

// Agenda pública do Google Agenda da associação (ID não é segredo).
const AGENDA_ID = 'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com';

const formatar = (inicio: string, diaInteiro: boolean) =>
  new Date(inicio).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long', day: '2-digit', month: 'long',
    ...(diaInteiro ? {} : { hour: '2-digit', minute: '2-digit' }),
  });

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  let proximos: Awaited<ReturnType<typeof listarProximosEventos>> | null = null;
  try {
    proximos = await listarProximosEventos(AGENDA_ID);
  } catch {
    proximos = null;
  }
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Agenda da associação</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <section className="perfis-bloco portal-bloco" aria-labelledby="proximos">
        <header className="perfis-faixa">
          <h2 id="proximos">Próximos eventos</h2>
        </header>
        {proximos === null && <p className="perfis-corpo">Não foi possível carregar a lista agora. Veja o calendário abaixo.</p>}
        {proximos?.length === 0 && <p className="perfis-corpo">Nenhum evento nos próximos 30 dias.</p>}
        <ul className="perfis-lista">
          {proximos?.map((e) => (
            <li className="perfis-linha" key={e.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{e.titulo}</span>
                <span className="perfis-data">{formatar(e.inicio, e.diaInteiro)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda">
        <header className="perfis-faixa">
          <h2 id="agenda">Calendário</h2>
        </header>
        <div className="perfis-corpo">
          <iframe
            title="Agenda da associação"
            src={`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(AGENDA_ID)}&ctz=America%2FSao_Paulo&mode=AGENDA&showTitle=0&showPrint=0&showTabs=0&showCalendars=0&showTz=0`}
            style={{ width: '100%', height: 480, border: 0 }}
            loading="lazy"
          />
        </div>
      </section>
    </div>
  );
}
