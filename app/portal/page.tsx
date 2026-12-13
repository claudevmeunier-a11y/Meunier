import { notFound } from 'next/navigation';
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

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Portal do morador</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 4 13c0-4 3-8 9-9 0 6-2 11-2 16Z" /><path d="M4 20c3-4 6-7 10-9" /></svg>
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco portal-bloco" aria-labelledby="comunicados">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 4h16v12H5.2L4 17.2Z" /><path d="M8 9h8M8 12h5" /></svg>
          <h2 id="comunicados">Comunicados</h2>
        </header>
        {comunicados.length === 0 && <p className="perfis-corpo">Nenhum comunicado publicado no momento.</p>}
        <ul className="perfis-lista">
          {comunicados.map((c) => (
            <li className="perfis-linha" key={c.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{c.titulo}</span>
                <span className="perfis-papel" style={{ whiteSpace: 'pre-line' }}>{c.corpo}</span>
                {c.publicadoEm && <span className="perfis-data">Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
          <h2 id="agenda">Agenda da associação</h2>
        </header>
        <div className="perfis-corpo">
          <iframe
            className="agenda-celular"
            title="Agenda da associação em lista"
            src={`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(AGENDA_ID)}&ctz=America%2FSao_Paulo&mode=AGENDA&showTitle=0&showPrint=0&showTabs=0&showCalendars=0&showTz=0`}
            style={{ width: '100%', height: 420, border: 0 }}
            loading="lazy"
          />
          <iframe
            className="agenda-desktop"
            title="Agenda da associação em semana"
            src={`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(AGENDA_ID)}&ctz=America%2FSao_Paulo&mode=WEEK&showTitle=0&showPrint=0&showTabs=0&showCalendars=0&showTz=0`}
            style={{ width: '100%', height: 480, border: 0 }}
            loading="lazy"
          />
        </div>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="unidade">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>
          <h2 id="unidade">Minha unidade</h2>
        </header>
        {unidades.length === 0 && <p className="perfis-corpo">Nenhuma unidade vinculada à sua conta. Fale com a administração.</p>}
        {unidades.map((v) => (
          <div className="perfis-corpo" key={v.vinculoId}>
            <div className="perfis-dados">
              <span className="perfis-nome">{v.unidade.identificador}</span>
              <span className="perfis-papel">
                {v.unidade.tipo}
                {v.unidade.agrupamento ? ` · ${v.unidade.agrupamento}` : ''}
                {v.unidade.numero ? ` · nº ${v.unidade.numero}` : ''}
              </span>
              <span className="perfis-data">Vínculo: {v.tipo}</span>
            </div>
            {(fichas[v.unidade.id] ?? []).length === 0 && <p>Nenhum item cadastrado.</p>}
            <ul className="perfis-lista">
              {(fichas[v.unidade.id] ?? []).map((i) => (
                <li className="perfis-linha" key={i.id}>
                  <span>
                    {ROTULOS_CATEGORIA[i.categoria]}: {Object.values(i.dados).join(' · ')}
                    {i.estado === 'pendente' ? ' (aguardando validação)' : ''}
                    {i.saidaSolicitadaEm ? ' (saída solicitada)' : ''}
                  </span>
                  {i.estado === 'validado' && !i.saidaSolicitadaEm && (
                    <form action={solicitarSaidaAcao}>
                      <input type="hidden" name="itemId" value={i.id} />
                      <button className="botao" type="submit">Pedir saída</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <details>
              <summary>Incluir pessoa, pet ou veículo</summary>
              <form action={solicitarItemAcao} className="perfis-form">
                <input type="hidden" name="unidadeId" value={v.unidade.id} />
                <CamposFicha />
                <button className="perfis-cadastrar" type="submit">Enviar para validação</button>
              </form>
            </details>
          </div>
        ))}
      </section>
    </div>
  );
}
