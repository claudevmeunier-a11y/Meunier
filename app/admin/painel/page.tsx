import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, situacaoPrazo, type PainelAdministrativo, type SituacaoPrazo } from '@/src/painel/administrativo';
import { compromissosDoDia, type Compromisso } from '@/src/painel/agenda_dia';
import { resumoDoDia, saudacao, type ResumoDia } from '@/src/painel/resumo_dia';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import type { ChaveIcone } from '@/src/site/areas';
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

  let resumo: ResumoDia | null = null;
  let erroResumo = false;
  try { resumo = await resumoDoDia(obterPool(), ctx, hoje); } catch { erroResumo = true; }
  const primeiroNome = (await nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId)).split(/\s+/)[0];

  const ind = painel?.indicadores;
  const temAtencao = Boolean(ind) || resumo?.reservasPendentes != null || resumo?.ocorrenciasAbertas != null;
  const temHoje = Boolean(ind) || resumo?.reservasHoje != null || resumo?.visitasFoodTruckHoje != null;
  const semana = semanaDe(dia);

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="resumo-saudacao">{saudacao()}{primeiroNome ? `, ${primeiroNome}` : ''}</h1>
          <p className="painel-data">{dataPorExtenso(hoje)} · <strong>Golden Park Ecolazer Residence</strong></p>
        </div>
        {verFila && <Link href="/admin/solicitacoes/nova" className="botao agenda-novo">＋ Nova solicitação</Link>}
      </div>

      {!verFila && !verAgenda && <p className="perfis-aviso" role="status">Sua conta não tem permissão para ver os indicadores, a fila ou a agenda.</p>}

      {(erroFila || erroResumo) && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar todos os indicadores. Atualize a página para tentar de novo.</p>}

      {temAtencao && (
        <section aria-labelledby="atencao-titulo">
          <h2 id="atencao-titulo" className="resumo-secao">Precisa da sua atenção</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/solicitacoes?filtro=novas" rotulo="Novas solicitações" valor={ind.novas} icone="doc" tom="verde" atencao />}
            {ind && <Cartao href={ind.prazoVencido === null ? '/admin/prazos' : '/admin/solicitacoes?filtro=vencidas'} rotulo={ind.prazoVencido === null ? 'Prazos não cadastrados' : 'Prazo vencido'} valor={ind.prazoVencido} icone="relogio" tom="verde" atencao critico />}
            {resumo?.reservasPendentes != null && <Cartao href="/admin/reservas" rotulo="Reservas para aprovar" valor={resumo.reservasPendentes} icone="calendario" tom="verde" atencao />}
            {resumo?.ocorrenciasAbertas != null && <Cartao href="/admin/ocorrencias" rotulo="Ocorrências abertas" valor={resumo.ocorrenciasAbertas} icone="megafone" tom="verde" atencao />}
          </div>
        </section>
      )}
      {temHoje && (
        <section aria-labelledby="hoje-titulo">
          <h2 id="hoje-titulo" className="resumo-secao">Hoje no Golden Park</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/solicitacoes?filtro=em_analise" rotulo="Solicitações em análise" valor={ind.emAnalise} icone="doc" tom="info" />}
            {ind && <Cartao href="/admin/solicitacoes?filtro=concluidas_hoje" rotulo="Concluídas hoje" valor={ind.concluidasHoje} icone="confirmar" tom="verde" />}
            {resumo?.reservasHoje != null && <Cartao href="/admin/reservas" rotulo="Reservas hoje" valor={resumo.reservasHoje} icone="calendario" tom="info" />}
            {resumo?.visitasFoodTruckHoje != null && <Cartao href="/admin/food-truck" rotulo="Food Trucks hoje" valor={resumo.visitasFoodTruckHoje} icone="pacote" tom="dourado" />}
          </div>
        </section>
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

/** Cartão de indicador: ícone à esquerda, número e rótulo. Com pendência, muda de cor (dourado ou, se crítico, vermelho). */
function Cartao({ href, rotulo, valor, icone, tom, atencao, critico }: {
  href: string; rotulo: string; valor: number | null; icone: ChaveIcone; tom: 'verde' | 'dourado' | 'info'; atencao?: boolean; critico?: boolean;
}) {
  const cor = atencao && valor ? (critico ? 'vermelho' : 'dourado') : tom;
  return (
    <Link href={href} className={`resumo-cartao${atencao && valor ? ` resumo-pendente-${cor}` : ''}`}>
      <span className={`resumo-icone painel-ind-${cor}`}><Icone chave={icone} /></span>
      <span className="resumo-texto"><strong>{valor ?? '—'}</strong><span>{rotulo}</span></span>
    </Link>
  );
}
