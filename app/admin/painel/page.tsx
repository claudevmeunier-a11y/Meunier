import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, type PainelAdministrativo } from '@/src/painel/administrativo';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
import { ListaOcorrencias, type BuscaOcorrencias } from '@/src/site/admin/lista-ocorrencias';
import { resumoDoDia, saudacao, type ResumoDia } from '@/src/painel/resumo_dia';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import type { ChaveIcone } from '@/src/site/areas';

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

  let resumo: ResumoDia | null = null;
  let erroResumo = false;
  try { resumo = await resumoDoDia(obterPool(), ctx, hoje); } catch { erroResumo = true; }
  const primeiroNome = (await nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId)).split(/\s+/)[0];

  const ind = painel?.indicadores;
  const temAtencao = Boolean(ind) || resumo?.reservasPendentes != null;
  const temHoje = Boolean(ind) || resumo?.reservasHoje != null || resumo?.visitasFoodTruckHoje != null;

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="resumo-saudacao">{saudacao()}{primeiroNome ? `, ${primeiroNome}` : ''}</h1>
          <p className="painel-data">{dataPorExtenso(hoje)} · <strong>Golden Park Ecolazer Residence</strong></p>
        </div>
      </div>

      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      {!verFila && !verOcorrencias && <p className="perfis-aviso" role="status">Sua conta não tem permissão para ver as ocorrências. A agenda está no menu Agenda.</p>}
      {(erroFila || erroResumo) && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar todos os indicadores. Atualize a página para tentar de novo.</p>}

      {temAtencao && (
        <section aria-labelledby="atencao-titulo">
          <h2 id="atencao-titulo" className="resumo-secao">Precisa da sua atenção</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/painel?filtro=novas#ocorrencias" rotulo="Ocorrências novas" valor={ind.novas} icone="doc" tom="verde" atencao />}
            {ind && <Cartao href={ind.prazoVencido === null ? '/admin/prazos' : '/admin/painel?filtro=vencidas#ocorrencias'} rotulo={ind.prazoVencido === null ? 'Prazos não cadastrados' : 'Fora do prazo'} valor={ind.prazoVencido} icone="relogio" tom="verde" atencao critico />}
            {resumo?.reservasPendentes != null && <Cartao href="/admin/reservas" rotulo="Reservas para aprovar" valor={resumo.reservasPendentes} icone="calendario" tom="verde" atencao />}
          </div>
        </section>
      )}
      {temHoje && (
        <section aria-labelledby="hoje-titulo">
          <h2 id="hoje-titulo" className="resumo-secao">Hoje no Golden Park</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/painel?filtro=em_analise#ocorrencias" rotulo="Ocorrências em análise" valor={ind.emAnalise} icone="doc" tom="info" />}
            {ind && <Cartao href="/admin/painel?filtro=concluidas_hoje#ocorrencias" rotulo="Concluídas hoje" valor={ind.concluidasHoje} icone="confirmar" tom="verde" />}
            {resumo?.reservasHoje != null && <Cartao href="/admin/reservas" rotulo="Reservas hoje" valor={resumo.reservasHoje} icone="calendario" tom="info" />}
            {resumo?.visitasFoodTruckHoje != null && <Cartao href="/admin/food-truck" rotulo="Food Trucks hoje" valor={resumo.visitasFoodTruckHoje} icone="pacote" tom="dourado" />}
          </div>
        </section>
      )}

      {verFila && (
        <section className="painel-cartao painel-atalhos" aria-labelledby="mov-titulo">
          <header className="painel-faixa"><Icone chave="predio" /><h2 id="mov-titulo">Movimentação de unidades</h2></header>
          <nav className="inicio-grade" aria-labelledby="mov-titulo">
            <Link className="inicio-cartao" href="/admin/servicos#saidas">
              <span className="inicio-cartao-icone"><Icone chave="saida" /></span>
              <span className="inicio-cartao-titulo">Aviso de saída</span>
            </Link>
            <Link className="inicio-cartao" href="/admin/servicos#mudancas">
              <span className="inicio-cartao-icone"><Icone chave="caixa" /></span>
              <span className="inicio-cartao-titulo">Autorização de mudança</span>
            </Link>
          </nav>
        </section>
      )}

      {(verFila || verOcorrencias) && <ListaOcorrencias ctx={ctx} busca={busca} verSolicitacoes={verFila} verOcorrencias={verOcorrencias} />}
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
