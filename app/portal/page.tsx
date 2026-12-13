import { notFound } from 'next/navigation';
import { CabecalhoPagina } from '@/src/site/cabecalho_pagina';
import { listarPublicados } from '@/src/comunicacao/servico';
import { minhasUnidades } from '@/src/cadastro/servico';
import { minhaFicha, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { CamposFicha } from '@/src/site/campos-ficha';
import { solicitarItemAcao, solicitarSaidaAcao } from './acoes-ficha';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Portal do morador · Golden Park Ecolazer Residence' };

// Agenda pública do Google Agenda da associação (ID não é segredo).
const AGENDA_ID = 'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();

  let comunicados;
  let unidades;
  let fichas: Record<string, Awaited<ReturnType<typeof minhaFicha>>> = {};
  try {
    comunicados = await listarPublicados(obterPool(), sessao.ctx);
    unidades = await minhasUnidades(obterPool(), sessao.ctx);
    for (const v of unidades) fichas[v.unidade.id] = await minhaFicha(obterPool(), sessao.ctx, v.unidade.id);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) {
      return <p role="alert">Sua conta ainda não tem acesso ao portal. Fale com a administração.</p>;
    }
    throw erro;
  }

  return (
    <>
      <CabecalhoPagina titulo="Portal do morador" subtitulo="Seus dados, comunicados e pedidos em um só lugar." />
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}
      <section aria-labelledby="comunicados">
        <h2 id="comunicados">Comunicados</h2>
        {comunicados.length === 0 && <p>Nenhum comunicado publicado no momento.</p>}
        {comunicados.map((c) => (
          <article className="cartao" key={c.id}>
            <h3>{c.titulo}</h3>
            <p style={{ whiteSpace: 'pre-line' }}>{c.corpo}</p>
            {c.publicadoEm && <p><small>Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</small></p>}
          </article>
        ))}
      </section>
      <section aria-labelledby="agenda">
        <h2 id="agenda">Agenda da associação</h2>
        <p><small>Lista de eventos e visitas marcadas. Para marcar a visita de um Food Truck, use a página de agendamento.</small></p>
        <iframe
          title="Agenda da associação"
          src={`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(AGENDA_ID)}&ctz=America%2FSao_Paulo&mode=AGENDA&showTitle=0&showPrint=0&showTabs=0&showCalendars=0&showTz=0`}
          style={{ width: '100%', height: 480, border: 0 }}
          loading="lazy"
        />
      </section>
      <section aria-labelledby="unidade">
        <h2 id="unidade">Minha unidade</h2>
        {unidades.length === 0 && <p>Nenhuma unidade vinculada à sua conta. Fale com a administração.</p>}
        {unidades.map((v) => (
          <article className="cartao" key={v.vinculoId}>
            <h3>{v.unidade.identificador}</h3>
            <p>
              {v.unidade.tipo}
              {v.unidade.agrupamento ? ` · ${v.unidade.agrupamento}` : ''}
              {v.unidade.numero ? ` · nº ${v.unidade.numero}` : ''}
            </p>
            <p><small>Vínculo: {v.tipo}</small></p>
            <h4>Ficha da unidade</h4>
            {(fichas[v.unidade.id] ?? []).length === 0 && <p>Nenhum item cadastrado.</p>}
            <ul>
              {(fichas[v.unidade.id] ?? []).map((i) => (
                <li key={i.id}>
                  {ROTULOS_CATEGORIA[i.categoria]}: {Object.values(i.dados).join(' · ')}
                  {i.estado === 'pendente' ? ' (aguardando validação)' : ''}
                  {i.estado === 'validado' && !i.saidaSolicitadaEm && (
                    <form action={solicitarSaidaAcao} style={{ display: 'inline' }}>
                      <input type="hidden" name="itemId" value={i.id} />{' '}
                      <button type="submit">Pedir saída</button>
                    </form>
                  )}
                  {i.saidaSolicitadaEm ? ' (saída solicitada)' : ''}
                </li>
              ))}
            </ul>
            <details>
              <summary>Incluir pessoa, pet ou veículo</summary>
              <form action={solicitarItemAcao}>
                <input type="hidden" name="unidadeId" value={v.unidade.id} />
                <CamposFicha />
                <button type="submit">Enviar para validação</button>
              </form>
            </details>
          </article>
        ))}
        <p><small>Em breve: solicitação de atualização cadastral.</small></p>
      </section>
    </>
  );
}
