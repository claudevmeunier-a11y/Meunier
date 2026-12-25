import Link from 'next/link';
import { redirect } from 'next/navigation';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { CALENDARIOS, listarEventos, resumoEventosPorTipo, TIPOS_EVENTO, visitasDoAno, type Calendario, type TipoEvento } from '@/src/servicos/eventos_associacao';
import { visitasAvaliaveis } from '@/src/servicos/food_truck_avaliacoes';
import { AvaliarVisitas } from './avaliar-visitas';
const ROTULO_FT: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre' };
const SITUACAO_VISITA: Record<string, { rotulo: string; classe: string }> = {
  confirmada: { rotulo: 'Confirmado', classe: 'ft-situacao-confirmada' },
  cancelada: { rotulo: 'Cancelado', classe: 'ft-situacao-cancelada' },
  falta: { rotulo: 'Faltou', classe: 'ft-situacao-falta' },
  agendada: { rotulo: 'A confirmar', classe: 'ft-situacao-agendada' },
};
import { cadastrarEventoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda · Golden Park Ecolazer Residence' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

import { DestaquesRotativos } from '../destaques-rotativos';
import { destaquesDeHoje } from '@/src/site/destaques-agenda';
import { hojeSaoPaulo } from '@/src/painel/datas';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; ano?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/eventos');
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('agenda.ver')) return <p role="alert">Sua conta não tem acesso à agenda de eventos.</p>;
  const podeCriar = permissoes.has('agenda.criar');
  const { ok, erro, ano: anoParam } = await searchParams;
  const anoAtual = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 4));
  const ano = /^\d{4}$/.test(anoParam ?? '') ? Number(anoParam) : anoAtual;
  const eventos = await listarEventos(pool, sessao.ctx, ano);
  const resumo = await resumoEventosPorTipo(pool, sessao.ctx, ano);
  const visitas = await visitasDoAno(pool, sessao.ctx, ano);
  // Visitas já realizadas que este morador pode avaliar. Sem a permissão, a lista nem é consultada.
  const paraAvaliar = permissoes.has('food_truck.avaliar')
    ? await visitasAvaliaveis(pool, sessao.ctx, hojeSaoPaulo(), 6).catch(() => [])
    : [];
  // Caixa em flash com os eventos de hoje (mesma da tela inicial do morador).
  const hojeFlash = hojeSaoPaulo();
  const destaques = await destaquesDeHoje(pool, sessao.ctx, hojeFlash, (data, id) => `/portal/agenda/evento?data=${data}&id=${encodeURIComponent(id)}`);
  const data = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

  return (
    <div className="perfis-tela ft-compacto">
      <div className="perfis-titulo">
        <h1>Agenda</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <DestaquesRotativos itens={destaques} dataHoje={hojeFlash.split('-').reverse().join('/')} />
      <p><Link href="/portal/food-truck">Ver agenda do food truck</Link></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {paraAvaliar.length > 0 && (
        <section className="perfis-bloco" aria-labelledby="avaliar-ft">
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" /></svg>
            <span id="avaliar-ft">Avalie as visitas do Food Truck</span>
          </header>
          <div className="perfis-conteudo">
            <p>Sua nota ajuda a Administração e o próprio fornecedor. Você pode mudá-la depois.</p>
            <AvaliarVisitas visitas={paraAvaliar} />
          </div>
        </section>
      )}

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
            <p><label>Nome do evento<br /><input name="titulo" required maxLength={200} className="perfis-largura-total" placeholder="Ex.: Festa de Natal 2026" /></label></p>
            <p>
              <label>Tipo<br />
                <select name="tipo" required defaultValue="festa_natal">
                  {(Object.keys(TIPOS_EVENTO) as TipoEvento[]).map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
                </select>
              </label>
            </p>
            <p><label>Data<br /><input name="data" type="date" required /></label></p>
            {permissoes.has('agenda.escolher') ? (
              <p>
                <label>Agenda<br />
                  <select name="agenda" required defaultValue="associacao">
                    {(Object.keys(CALENDARIOS) as Calendario[]).map((a) => <option key={a} value={a}>{CALENDARIOS[a]}</option>)}
                  </select>
                </label>
              </p>
            ) : (
              <p><small>Será registrado na agenda de {permissoes.has('cadastro.gerenciar') ? 'Associação' : 'Restaurante'}.</small></p>
            )}
            <p><label>Observações (opcional)<br /><textarea name="descricao" rows={2} maxLength={1000} className="perfis-largura-total" /></label></p>
            <button className="botao" type="submit">Cadastrar evento</button>
          </form>
        </section>
      )}

      {(Object.keys(CALENDARIOS) as Calendario[]).filter((cal) => cal !== 'food_truck').map((cal) => {
        const itens = eventos.filter((e) => e.agenda === cal);
        return (
          <section key={cal} className="perfis-bloco" aria-labelledby={`cal-${cal}`}>
            <header className="perfis-faixa">
              <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18" /></svg>
              <span id={`cal-${cal}`}>{CALENDARIOS[cal]} · {itens.length}</span>
            </header>
            {itens.length === 0 && <p className="perfis-vazio">Nenhum evento de {CALENDARIOS[cal].toLowerCase()} em {ano}.</p>}
            <ul className="perfis-lista">
              {itens.map((e) => (
                <li key={e.id} className="ft-linha">
                  <span className="ft-linha-texto"><strong>{data(e.data)}</strong> · {e.titulo} · {TIPOS_EVENTO[e.tipo]}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="perfis-bloco" aria-labelledby="cal-food-truck">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18" /></svg>
          <span id="cal-food-truck">Food Truck · {visitas.length + eventos.filter((e) => e.agenda === 'food_truck').length}</span>
        </header>
        {visitas.length + eventos.filter((e) => e.agenda === 'food_truck').length === 0 && <p className="perfis-vazio">Nenhuma visita de food truck em {ano}.</p>}
        <ul className="perfis-lista">
          {eventos.filter((e) => e.agenda === 'food_truck').map((e) => (
            <li key={e.id} className="ft-linha">
              <span className="ft-linha-texto"><strong>{data(e.data)}</strong> · {e.titulo} · {TIPOS_EVENTO[e.tipo]}</span>
            </li>
          ))}
          {visitas.map((v, i) => (
            <li key={`${v.data}-${i}`} className="ft-linha">
              <span className="ft-linha-texto"><strong>{data(v.data)}</strong> · {v.nome} · {ROTULO_FT[v.categoria] ?? v.categoria}</span>
              <span className={`ft-situacao ${SITUACAO_VISITA[v.estado]?.classe ?? ''}`}>{SITUACAO_VISITA[v.estado]?.rotulo ?? v.estado}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
