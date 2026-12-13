import { notFound } from 'next/navigation';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda · Golden Park Ecolazer Residence' };

// Agenda pública do Google Agenda da associação (ID não é segredo).
const AGENDA_ID = 'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com';

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  await exigirAcessoPortal(sessao);
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Agenda da associação</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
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
