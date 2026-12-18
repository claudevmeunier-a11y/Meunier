import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, situacaoPrazo, type PainelAdministrativo, type SituacaoPrazo } from '@/src/painel/administrativo';
import { dataCurta, dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Painel administrativo · Golden Park Ecolazer Residence' };

const ROTULO_PRAZO: Record<SituacaoPrazo, string> = { vencido: 'Vencido', hoje: 'Hoje', amanha: 'Amanhã', futuro: '', sem_prazo: 'Sem prazo' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const hoje = hojeSaoPaulo();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const verFila = permissoes.has('servicos.decidir');

  let painel: PainelAdministrativo | null = null;
  let erroFila = false;
  if (verFila) { try { painel = await painelAdministrativo(obterPool(), ctx, hoje); } catch { erroFila = true; } }

  const ind = painel?.indicadores;

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Painel administrativo</h1>
          <p className="painel-data">{dataPorExtenso(hoje)}</p>
        </div>
      </div>

      {!verFila && <p className="perfis-aviso" role="status">Sua conta não tem permissão para ver os indicadores e a fila. A agenda está no menu Agenda.</p>}

      {verFila && (
        <>
        <h2 className="painel-subtitulo" id="ind-titulo">Ocorrências</h2>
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
              <p className="perfis-vazio">Nenhuma ocorrência aguardando atendimento.</p>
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
                        <td><Link href={s.tipo === 'ocorrencia' ? `/admin/servicos/ocorrencia/${s.id}` : `/admin/servicos/${s.tipo}/${s.id}`} className="painel-analisar">{s.tipo === 'ocorrencia' ? 'Responder ›' : 'Analisar ›'}</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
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
