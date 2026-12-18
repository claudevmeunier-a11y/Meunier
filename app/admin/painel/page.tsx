import Link from 'next/link';
import { indicadoresFoodTruck, JANELA_FALTAS_DIAS } from '@/src/servicos/food_truck_central';
import { IndicadorGerencial } from '@/src/site/admin/indicador';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, type PainelAdministrativo } from '@/src/painel/administrativo';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
import type { BuscaOcorrencias } from '@/src/site/admin/lista-ocorrencias';
import { resumoDoDia, saudacao, type ResumoDia } from '@/src/painel/resumo_dia';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import type { ChaveIcone } from '@/src/site/areas';

export const dynamic = 'force-dynamic';

/**
 * Implantação por módulos: por enquanto o Início mostra só o painel de controle dos Food Trucks (primeiro módulo).
 * Os demais quadros (ocorrências, reservas, movimentação de unidades) voltam quando este valor for true.
 */
const OUTROS_MODULOS_NO_INICIO = false;

const IC = { viewBox: '0 0 24 24', width: 30, height: 30, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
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

  const verFoodTruck = permissoes.has('food_truck.gerenciar');
  let indFt: Awaited<ReturnType<typeof indicadoresFoodTruck>> | null = null;
  let erroFt = false;
  if (verFoodTruck) { try { indFt = await indicadoresFoodTruck(obterPool(), ctx, hoje); } catch { erroFt = true; } }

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
      {OUTROS_MODULOS_NO_INICIO && !verFila && !verOcorrencias && <p className="perfis-aviso" role="status">A agenda está no menu Agenda.</p>}
      {OUTROS_MODULOS_NO_INICIO && (erroFila || erroResumo) && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar todos os indicadores. Atualize a página para tentar de novo.</p>}

      {verFoodTruck && indFt && (
        <section aria-labelledby="ft-inicio-titulo">
          <h2 id="ft-inicio-titulo" className="resumo-secao">Controle de Food Trucks</h2>
          <div className="painel-indicadores">
            <IndicadorGerencial href="/admin/food-truck/fornecedores" rotulo="Fornecedores cadastrados" valor={indFt.fornecedores} periodo="Total atual" tom="verde"
              icone={<svg {...IC}><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></svg>} />
            <IndicadorGerencial href="/admin/food-truck?ver=visitas#registros" rotulo="Visitas agendadas" valor={indFt.visitasAgendadas} periodo="De hoje em diante" tom="dourado"
              icone={<svg {...IC}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>} />
            <IndicadorGerencial href="/admin/food-truck?ver=fila#registros" rotulo="Na fila de espera" valor={indFt.naFila} periodo="Datas de hoje em diante" tom="dourado"
              icone={<svg {...IC}><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M17 11h4M17 15h4" /></svg>} />
            <IndicadorGerencial href="/admin/food-truck/comparecimento?situacao=aguardando" rotulo="Faltas pendentes de tratamento" valor={indFt.faltasPendentes} periodo={`Últimos ${JANELA_FALTAS_DIAS} dias`} tom="vermelho"
              icone={<svg {...IC}><path d="M12 3 2 20h20zM12 10v4M12 17.5v.5" /></svg>} />
          </div>
          <p><Link className="botao" href="/admin/food-truck">Abrir a gestão de Food Trucks</Link></p>
        </section>
      )}
      {!verFoodTruck && <p className="perfis-aviso" role="status">Sua conta ainda não tem acesso ao Controle de Food Trucks.</p>}
      {erroFt && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar os indicadores do Food Truck. Atualize a página.</p>}

      {OUTROS_MODULOS_NO_INICIO && temAtencao && (
        <section aria-labelledby="atencao-titulo">
          <h2 id="atencao-titulo" className="resumo-secao">Precisa da sua atenção</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/ocorrencias?filtro=novas" rotulo="Ocorrências novas" valor={ind.novas} icone="doc" tom="verde" atencao />}
            {ind && <Cartao href={ind.prazoVencido === null ? '/admin/prazos' : '/admin/ocorrencias?filtro=vencidas'} rotulo={ind.prazoVencido === null ? 'Prazos não cadastrados' : 'Fora do prazo'} valor={ind.prazoVencido} icone="relogio" tom="verde" atencao critico />}
            {resumo?.reservasPendentes != null && <Cartao href="/admin/reservas" rotulo="Reservas para aprovar" valor={resumo.reservasPendentes} icone="calendario" tom="verde" atencao />}
          </div>
        </section>
      )}
      {OUTROS_MODULOS_NO_INICIO && temHoje && (
        <section aria-labelledby="hoje-titulo">
          <h2 id="hoje-titulo" className="resumo-secao">Hoje no Golden Park</h2>
          <div className="resumo-grade">
            {ind && <Cartao href="/admin/ocorrencias?filtro=em_analise" rotulo="Ocorrências em análise" valor={ind.emAnalise} icone="doc" tom="info" />}
            {ind && <Cartao href="/admin/ocorrencias?filtro=concluidas_hoje" rotulo="Concluídas hoje" valor={ind.concluidasHoje} icone="confirmar" tom="verde" />}
            {resumo?.reservasHoje != null && <Cartao href="/admin/reservas" rotulo="Reservas hoje" valor={resumo.reservasHoje} icone="calendario" tom="info" />}
            {resumo?.visitasFoodTruckHoje != null && <Cartao href="/admin/food-truck" rotulo="Food Trucks hoje" valor={resumo.visitasFoodTruckHoje} icone="pacote" tom="dourado" />}
          </div>
        </section>
      )}

      {OUTROS_MODULOS_NO_INICIO && verFila && (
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
