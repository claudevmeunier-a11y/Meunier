import Link from 'next/link';
import { notFound } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { listarEventos, resumoEventosPorTipo, TIPOS_EVENTO, type TipoEvento } from '@/src/servicos/eventos_associacao';
import { cadastrarEventoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda de eventos · Golden Park Ecolazer Residence' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; ano?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('agenda.ver')) return <p role="alert">Sua conta não tem acesso à agenda de eventos.</p>;
  const podeCriar = permissoes.has('agenda.criar');
  const { ok, erro, ano: anoParam } = await searchParams;
  const anoAtual = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 4));
  const ano = /^\d{4}$/.test(anoParam ?? '') ? Number(anoParam) : anoAtual;
  const eventos = await listarEventos(pool, sessao.ctx, ano);
  const resumo = await resumoEventosPorTipo(pool, sessao.ctx, ano);

  return (
    <div className="perfis-tela ft-compacto">
      <div className="perfis-titulo">
        <h1>Agenda de eventos</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><Link href="/portal/food-truck">Ver agenda do food truck</Link></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="ano-resumo">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></svg>
          <span id="ano-resumo">Eventos em {ano}: {eventos.length}</span>
        </header>
        <div className="perfis-conteudo">
          <form method="get" className="ft-linha">
            <label>Ano <input name="ano" type="number" min={2000} max={2100} defaultValue={ano} /></label>
            <button className="botao" type="submit">Ver</button>
          </form>
          <ul className="perfis-lista">
            {(Object.keys(TIPOS_EVENTO) as TipoEvento[]).map((t) => (
              <li key={t} className="ft-linha">
                <span className="ft-linha-texto">{TIPOS_EVENTO[t]}</span>
                <strong>{resumo[t]}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {podeCriar && (
        <section className="perfis-bloco" aria-labelledby="novo-evento">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M12 5v14M5 12h14" /></svg>
            <span id="novo-evento">Novo evento</span>
          </header>
          <form action={cadastrarEventoAcao} className="perfis-conteudo">
            <p><label>Nome do evento<br /><input name="titulo" required maxLength={200} style={{ width: '100%' }} placeholder="Ex.: Festa de Natal 2026" /></label></p>
            <p>
              <label>Tipo<br />
                <select name="tipo" required defaultValue="festa_natal">
                  {(Object.keys(TIPOS_EVENTO) as TipoEvento[]).map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
                </select>
              </label>
            </p>
            <p><label>Data<br /><input name="data" type="date" required /></label></p>
            <p><label>Observações (opcional)<br /><textarea name="descricao" rows={2} maxLength={1000} style={{ width: '100%' }} /></label></p>
            <button className="botao" type="submit">Cadastrar evento</button>
          </form>
        </section>
      )}

      <section className="perfis-bloco" aria-labelledby="lista-eventos">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18" /></svg>
          <span id="lista-eventos">Eventos de {ano}</span>
        </header>
        {eventos.length === 0 && <p className="perfis-vazio">Nenhum evento cadastrado em {ano}.</p>}
        <ul className="perfis-lista">
          {eventos.map((e) => (
            <li key={e.id} className="ft-linha">
              <span className="ft-linha-texto">
                <strong>{new Date(`${e.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong> · {e.titulo} · {TIPOS_EVENTO[e.tipo]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
