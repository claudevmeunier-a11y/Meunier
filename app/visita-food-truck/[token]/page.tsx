import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { lerTokenAcao, visitaDoLink } from '@/src/servicos/food_truck_link_email';
import { obterPool } from '@/src/nucleo/pool';
import { executarAcaoLinkAcao } from './acoes';
import { CienteRegras } from '@/app/portal/food-truck/ciente-regras';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Visita do Food Truck · Golden Park Ecolazer Residence', robots: { index: false, follow: false } };

const dataBr = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * Página aberta pelo botão do e-mail. Abrir não muda nada: a ação só acontece no botão desta página.
 * Mostra apenas nome do food truck, data, horário e situação.
 */
export default async function Pagina({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ feito?: string; erro?: string }> }) {
  const { token } = await params;
  const { feito, erro } = await searchParams;
  const t = lerTokenAcao(decodeURIComponent(token));
  const v = t ? await visitaDoLink(obterPool(), t.organizacaoId, t.agendamentoId).catch(() => null) : null;
  const portal = <p><a className="botao botao-secundario" href="/portal/food-truck">Abrir o portal do Food Truck</a></p>;

  if (feito === 'confirmar' || feito === 'cancelar') {
    return (
      <main>
        <CabecalhoPagina titulo={feito === 'confirmar' ? 'Presença confirmada' : 'Visita cancelada'} subtitulo={v ? `${v.nome} · ${dataBr(v.data)}` : 'Food Truck'} />
        <section className="secao cartao visita-link">
          <p>{feito === 'confirmar' ? `Obrigado! Esperamos você das ${v?.horario ?? ''}.` : 'Sua visita foi cancelada dentro do prazo, sem falta. A vaga foi liberada.'}</p>
          {portal}
        </section>
      </main>
    );
  }

  if (!t || !v) {
    return (
      <main>
        <CabecalhoPagina titulo="Link expirado" subtitulo="Food Truck" />
        <section className="secao cartao visita-link">
          <p>Este link não vale mais. Ele só funciona até o horário limite do dia da visita. Veja sua visita pelo portal.</p>
          {portal}
        </section>
      </main>
    );
  }

  const confirmar = t.acao === 'confirmar';
  const jaFeito = confirmar ? v.estado === 'confirmada' : v.estado === 'cancelada';
  const ativa = v.estado === 'agendada' || v.estado === 'confirmada';
  return (
    <main>
      <CabecalhoPagina titulo={confirmar ? 'Confirmar presença' : 'Cancelar visita'} subtitulo={`${v.nome} · ${dataBr(v.data)} · ${v.horario}`} />
      <section className="secao cartao visita-link">
        {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro.slice(0, 200)}</p>}
        {jaFeito ? (
          <p>{confirmar ? 'Esta visita já está confirmada.' : 'Esta visita já foi cancelada.'}</p>
        ) : !ativa ? (
          <p>Esta visita não pode mais ser alterada.</p>
        ) : (
          <form action={executarAcaoLinkAcao}>
            <input type="hidden" name="token" value={decodeURIComponent(token)} />
            <p>{confirmar
              ? `Toque no botão para confirmar que o ${v.nome} virá hoje.`
              : `Toque no botão para cancelar a visita. Cancelando até as ${v.horaLimite}h, não há falta.`}</p>
            {confirmar && <CienteRegras />}
            <button className={confirmar ? 'botao' : 'botao botao-perigo'} type="submit">{confirmar ? 'Confirmar presença' : 'Cancelar a visita'}</button>
          </form>
        )}
        {portal}
      </section>
    </main>
  );
}
