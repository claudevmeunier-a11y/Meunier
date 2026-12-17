import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, situacaoPrazo, type PainelAdministrativo, type SituacaoPrazo } from '@/src/painel/administrativo';
import { compromissosDoDia, type Compromisso } from '@/src/painel/agenda_dia';
import { dataCurta, dataPorExtenso, dataValida, hojeSaoPaulo, semanaDe, somarDias } from '@/src/painel/datas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Painel administrativo · Golden Park Ecolazer Residence' };

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const ROTULO_PRAZO: Record<SituacaoPrazo, string> = { vencido: 'Vencido', hoje: 'Hoje', amanha: 'Amanhã', futuro: '', sem_prazo: 'Sem prazo' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const hoje = hojeSaoPaulo();
  const dia = dataValida((await searchParams).dia) ?? hoje;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const verFila = permissoes.has('servicos.decidir');
  const verAgenda = permissoes.has('agenda.ver');

  let painel: PainelAdministrativo | null = null;
  let compromissos: Compromisso[] | null = null;
  let erroFila = false;
  let erroAgenda = false;
  if (verFila) { try { painel = await painelAdministrativo(obterPool(), ctx, hoje); } catch { erroFila = true; } }
  if (verAgenda) { try { compromissos = await compromissosDoDia(obterPool(), ctx, dia); } catch { erroAgenda = true; } }

  const ind = painel?.indicadores;
  const semana = semanaDe(dia);

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Painel administrativo</h1>
          <p className="painel-data">{dataPorExtenso(hoje)}</p>
        </div>
      </div>

      {!verFila && !verAgenda && <p className="perfis-aviso" role="status">Sua conta não tem permissão para ver os indicadores, a fila ou a agenda.</p>}

      {verFila && (
        <>
        <h2 className="painel-subtitulo" id="ind-titulo">Solicitações</h2>
        <section className="painel-indicadores" aria-labelledby="ind-titulo">
          {erroFila && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar os indicadores. Atualize a página para tentar de novo.</p>}
          {ind && <>
            <Indicador href="/admin/solicitacoes?filtro=novas" rotulo="Novas" valor={ind.novas} icone="doc" tom="verde" />
            <Indicador href="/admin/solicitacoes?filtro=em_analise" rotulo="Em análise" valor={ind.emAnalise} icone="relogio" tom="dourado" />
            <Indicador href={ind.prazoVencido === null ? '/admin/prazos' : '/admin/solicitacoes?filtro=vencidas'} rotulo="Fora do prazo" valor={ind.prazoVencido} icone="alerta" tom="vermelho" nota="Definir prazos ›" />
            <Indicador href="/admin/solicitacoes?filtro=concluidas_hoje" rotulo="Concluídas hoje" valor={ind.concluidasHoje} icone="confirmar" tom="verde" />
          </>}
        </section>
        </>
      )}

      <div className="painel-conteudo">
        {verFila && painel && (
          <section className="painel-cartao painel-fila" aria-labelledby="fila-titulo">
            <header className="painel-faixa">
              <Icone chave="doc" />
              <h2 id="fila-titulo">Fila de atendimento</h2>
              <Link href="/admin/solicitacoes" className="painel-faixa-acao">Ver todas ›</Link>
            </header>
            {painel.fila.length === 0 ? (
              <p className="perfis-vazio">Nenhuma solicitação aguardando atendimento.</p>
            ) : (
              <table className="painel-tabela">
                <thead><tr><th scope="col">Solicitação</th><th scope="col">Unidade</th><th scope="col">Prazo</th><th scope="col">Ação</th></tr></thead>
                <tbody>
                  {painel.fila.map((s) => {
                    const sit = situacaoPrazo(s.prazo, hoje);
                    return (
                      <tr key={s.id}>
                        <td data-rotulo="Solicitação"><strong>{s.titulo}</strong><small>{s.protocolo}</small></td>
                        <td data-rotulo="Unidade">{s.unidade}</td>
                        <td data-rotulo="Prazo">{sit === 'futuro' ? dataCurta(s.prazo!) : <span className={`painel-selo painel-selo-${sit}`}>{ROTULO_PRAZO[sit]}</span>}</td>
                        <td><Link href={`/admin/servicos/${s.tipo}/${s.id}`} className="painel-analisar">Analisar ›</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        )}

        {verAgenda && (
          <section className="painel-cartao painel-agenda" aria-labelledby="agenda-titulo">
            <header className="painel-faixa">
              <Icone chave="calendario" />
              <h2 id="agenda-titulo">Agenda do dia</h2>
              {permissoes.has('agenda.criar') && <Link href={`/admin/agenda?modo=dia&data=${dia}&novo=1`} className="painel-faixa-acao" aria-label="Adicionar compromisso">＋</Link>}
            </header>
            <nav className="painel-semana" aria-label="Dias da semana">
              <Link href={`/admin/painel?dia=${somarDias(dia, -7)}`} className="painel-semana-seta" aria-label="Semana anterior">‹</Link>
              {semana.map((d, i) => (
                <Link key={d} href={`/admin/painel?dia=${d}`} className={`painel-dia${d === hoje ? ' is-hoje' : ''}`} aria-current={d === dia ? 'date' : undefined} aria-label={dataPorExtenso(d)}>
                  <span>{LETRAS[i]}</span><strong>{Number(d.slice(8))}</strong>
                </Link>
              ))}
              <Link href={`/admin/painel?dia=${somarDias(dia, 7)}`} className="painel-semana-seta" aria-label="Próxima semana">›</Link>
            </nav>
            {erroAgenda && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar a agenda.</p>}
            {compromissos && compromissos.length === 0 && <p className="perfis-vazio">Nenhum compromisso neste dia.</p>}
            {compromissos && compromissos.length > 0 && (
              <ol className="painel-linha">
                {compromissos.map((c, i) => (
                  <li key={i}><time>{c.horario ?? 'Dia todo'}</time><span>{c.titulo}<small>{c.categoria}{c.local ? ` · ${c.local}` : ''}</small></span></li>
                ))}
              </ol>
            )}
            <Link href={`/admin/agenda?data=${dia}`} className="painel-agenda-completa">Abrir agenda completa ›</Link>
          </section>
        )}
      </div>
    </>
  );
}

function Indicador({ href, rotulo, valor, icone, tom, nota }: {
  href?: string; rotulo: string; valor: number | null; icone: 'doc' | 'relogio' | 'confirmar' | 'alerta'; tom: 'verde' | 'dourado' | 'vermelho'; nota?: string;
}) {
  const corpo = (
    <>
      <span className="painel-ind-linha">
      <span className={`painel-ind-icone painel-ind-${tom}`}>
        {icone === 'alerta'
          ? <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 20h20zM12 10v4M12 17.5v.5" /></svg>
          : <Icone chave={icone} />}
      </span>
      <strong className={`painel-ind-numero${tom === 'vermelho' && valor ? ' painel-ind-alerta' : ''}`}>{valor ?? '—'}</strong>
      </span>
      <span className="painel-ind-rotulo">{rotulo}{valor === null && nota && <small>{nota}</small>}</span>
    </>
  );
  return href ? <Link href={href} className="painel-indicador painel-indicador-empilhado">{corpo}</Link> : <div className="painel-indicador painel-indicador-empilhado">{corpo}</div>;
}
