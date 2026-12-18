import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, type PainelAdministrativo } from '@/src/painel/administrativo';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
import { ListaOcorrencias, type BuscaOcorrencias } from '@/src/site/admin/lista-ocorrencias';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Painel administrativo · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<BuscaOcorrencias> }) {
  const { ctx } = await exigirAdministracao();
  const hoje = hojeSaoPaulo();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const verFila = permissoes.has('servicos.decidir');
  const verOcorrencias = permissoes.has('ocorrencias.administrar');
  const busca = await searchParams;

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

      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      {!verFila && !verOcorrencias && <p className="perfis-aviso" role="status">Sua conta não tem permissão para ver as ocorrências. A agenda está no menu Agenda.</p>}

      {verFila && (
        <>
        <h2 className="painel-subtitulo" id="ind-titulo">Ocorrências</h2>
        <section className="painel-indicadores" aria-labelledby="ind-titulo">
          {erroFila && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar os indicadores. Atualize a página para tentar de novo.</p>}
          {ind && <>
            <Indicador href="/admin/painel?filtro=novas#ocorrencias" rotulo="Novas" valor={ind.novas} icone="doc" tom="verde" />
            <Indicador href="/admin/painel?filtro=em_analise#ocorrencias" rotulo="Em análise" valor={ind.emAnalise} icone="relogio" tom="dourado" />
            <Indicador href={ind.prazoVencido === null ? '/admin/prazos' : '/admin/painel?filtro=vencidas#ocorrencias'} rotulo="Fora do prazo" valor={ind.prazoVencido} icone="alerta" tom="vermelho" nota="Definir prazos ›" />
            <Indicador href="/admin/painel?filtro=concluidas_hoje#ocorrencias" rotulo="Concluídas hoje" valor={ind.concluidasHoje} icone="confirmar" tom="verde" />
          </>}
        </section>
        </>
      )}

      {(verFila || verOcorrencias) && <ListaOcorrencias ctx={ctx} busca={busca} verSolicitacoes={verFila} verOcorrencias={verOcorrencias} />}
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
