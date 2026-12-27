import Link from 'next/link';
import { indicadoresFoodTruck } from '@/src/servicos/food_truck_central';
import { contarPosseParaVerificar } from '@/src/servicos/posse';
import { listarFornecedores } from '@/src/servicos/food_truck_fornecedores';
import { listarAgenda, type ItemAgenda } from '@/src/painel/agenda';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { Icone } from '@/src/site/icones';
import { painelAdministrativo, type PainelAdministrativo } from '@/src/painel/administrativo';
import { dataPorExtenso, hojeSaoPaulo, somarDias } from '@/src/painel/datas';
import type { BuscaOcorrencias } from '@/src/site/admin/lista-ocorrencias';
import { resumoDoDia, saudacao, type ResumoDia } from '@/src/painel/resumo_dia';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import type { ChaveIcone } from '@/src/site/areas';
import { AgendaResumo } from './agenda-resumo';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { GradeGestor } from '@/src/site/admin/grade-gestor';
import { agendaDoCentro } from '@/src/painel/mapa_gestao';
import { modulosDoInicio } from '@/src/painel/inicio_administrativo';
import { InicioAdministrativo, type PendenciaInicio } from '@/src/site/admin/inicio-administrativo';
import { RecarregarPeriodico } from '@/src/site/recarregar-periodico';
import { saudacaoSaoPaulo } from '@/src/painel/datas';
import { DEPARTAMENTOS, navegacaoPermitida } from '@/src/painel/departamentos';

export const dynamic = 'force-dynamic';

/**
 * Implantação por módulos: o Início mostra as pendências do Food Truck e a agenda de hoje e amanhã.
 * Os números gerais do Food Truck ficam na Central do Food (sem repetir aqui).
 * Os demais quadros (ocorrências, reservas, movimentação de unidades) voltam quando este valor for true.
 */
const OUTROS_MODULOS_NO_INICIO = false;

const IC = { viewBox: '0 0 24 24', width: 30, height: 30, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const metadata = { title: 'Início · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<BuscaOcorrencias> }) {
  const { ctx } = await exigirAdministracao();
  const hoje = hojeSaoPaulo();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  // Gestor do sistema: a tela inicial é a grade de módulos. Ele entra para
  // controlar a plataforma, e a Visão geral (fila, agenda, pendências do Food
  // Truck) é do trabalho administrativo do dia, que não é o dele.
  if (permissoes.has('sistema.configurar')) {
    const modulos = navegacaoPermitida(DEPARTAMENTOS.administracao!, permissoes)
      .map(({ id, rotulo, href, icone }) => ({ id, rotulo, href, icone }));
    return (
      <GradeGestor
        itens={[...modulos, { id: 'meu-perfil', rotulo: 'Meu perfil', href: '/meu-perfil', icone: 'pessoa' as const }]}
        descricao="Tudo o que a plataforma oferece, numa tela só."
      />
    );
  }

  // Piloto visual do Início Administrativo. O mapa da Diretoria e o Gestor permanecem distintos.
  if (permissoes.has('gestao.mapa')) {
    const pool = obterPool();
    const nome = await nomeDeBoasVindasDaConta(pool, ctx.usuarioId);
    const modulos = modulosDoInicio(permissoes);
    const verAgenda = modulos.ativos.some((m) => m.href === '/admin/agenda');
    const verFoodTruck = modulos.ativos.some((m) => m.href === '/admin/food-truck');
    const [agenda, ft, cadastros] = await Promise.all([
      verAgenda ? agendaDoCentro(pool, ctx, hoje, permissoes, true).catch(() => null) : undefined,
      verFoodTruck ? indicadoresFoodTruck(pool, ctx, hoje).catch(() => null) : undefined,
      verFoodTruck ? listarFornecedores(pool, ctx, hoje, { analise: 'em_analise' }).then((f) => f.length).catch(() => null) : undefined,
    ]);
    const pendencias: PendenciaInicio[] = verFoodTruck ? [
      { rotulo: 'Cadastros aguardando análise', valor: cadastros ?? null, href: '/admin/food-truck/fornecedores?analise=em_analise', icone: 'doc' },
      { rotulo: 'Faltas para tratar', valor: ft?.faltasPendentes ?? null, href: '/admin/food-truck/comparecimento?situacao=aguardando', icone: 'relogio', critica: true },
    ] : [];
    return (
      <div className="perfis-tela painel-inicio-tela">
        <div className="perfis-titulo">
          <h1>Início</h1>
        </div>
        <RecarregarPeriodico segundos={30} />
        <InicioAdministrativo hoje={hoje} nome={nome} saudacao={saudacaoSaoPaulo()} modulos={modulos} agenda={agenda} pendencias={pendencias} />
      </div>
    );
  }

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
  let emAnalise = 0;
  if (verFoodTruck) {
    try {
      indFt = await indicadoresFoodTruck(obterPool(), ctx, hoje);
      emAnalise = (await listarFornecedores(obterPool(), ctx, hoje, { analise: 'em_analise' })).length;
    } catch { erroFt = true; }
  }

  // Hoje e amanhã: agenda da associação, já com as visitas de food truck.
  const amanha = somarDias(hoje, 1);
  const verAgenda = permissoes.has('agenda.ver');
  let itensAgenda: ItemAgenda[] | null = null;
  // Quando o Google não responde, a lista vem só com o que está no banco: avisar,
  // em vez de deixar o gestor achar que a agenda está em dia.
  let googleIndisponivel = false;
  if (verAgenda) {
    try {
      const agenda = await listarAgenda(obterPool(), ctx, hoje, amanha);
      // Mesma fonte da agenda do morador: visitas do sistema, sem o arquivo do Google do Food Truck.
      itensAgenda = agenda.itens.filter((i) => !(i.origem === 'google' && i.calendario === 'food_truck'));
      googleIndisponivel = agenda.googleIndisponivel;
    } catch {
      itensAgenda = null;
    }
  }

  // Posse e aluguel: a administração vê no Início quantos pedidos aguardam verificação.
  const verPosse = permissoes.has('posse.verificar');
  let posseParaVerificar: number | null = null;
  if (verPosse) { try { posseParaVerificar = await contarPosseParaVerificar(obterPool(), ctx); } catch { posseParaVerificar = null; } }

  const ind = painel?.indicadores;
  const temAtencao = Boolean(ind) || resumo?.reservasPendentes != null;
  const temHoje = Boolean(ind) || resumo?.reservasHoje != null || resumo?.visitasFoodTruckHoje != null;

  return (
    <div className={`perfis-tela ft-central ft-campos${verFoodTruck && !OUTROS_MODULOS_NO_INICIO ? ' admin-inicio-ft' : ''}`}>
      <div className="perfis-titulo">
        <h1>{verFoodTruck ? 'Food Truck' : 'Início'}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {verFoodTruck && <NavegacaoFoodTruck atual="inicio" />}
      <p className="painel-data">{saudacao()}{primeiroNome ? `, ${primeiroNome}` : ''} · {dataPorExtenso(hoje)}</p>

      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      {OUTROS_MODULOS_NO_INICIO && !verFila && !verOcorrencias && <p className="perfis-aviso" role="status">A agenda está no menu Agenda.</p>}
      {OUTROS_MODULOS_NO_INICIO && (erroFila || erroResumo) && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar todos os indicadores. Atualize a página para tentar de novo.</p>}

      {verFoodTruck && indFt && (
        <section aria-labelledby="atencao-ft-titulo">
          <h2 id="atencao-ft-titulo" className="resumo-secao">Precisa da sua atenção</h2>
          <div className="resumo-grade">
            <Cartao href="/admin/food-truck/fornecedores?analise=em_analise" rotulo="Cadastros aguardando análise" valor={emAnalise} icone="doc" tom="verde" atencao />
            <Cartao href="/admin/food-truck/comparecimento?situacao=aguardando" rotulo="Faltas para tratar" valor={indFt.faltasPendentes} icone="relogio" tom="verde" atencao critico />
            <Cartao href="/admin/food-truck?ver=fila#registros" rotulo="Na fila de espera" valor={indFt.naFila} icone="pessoas" tom="verde" atencao />
          </div>
        </section>
      )}

      {verPosse && posseParaVerificar !== null && (
        <section aria-labelledby="atencao-posse-titulo">
          <h2 id="atencao-posse-titulo" className="resumo-secao">Posse e aluguel</h2>
          <div className="resumo-grade">
            <Cartao href="/admin/posse" rotulo="Posse para verificar" valor={posseParaVerificar} icone="escudo" tom="verde" atencao />
          </div>
        </section>
      )}

      {verAgenda && (
        <AgendaResumo hoje={hoje} amanha={amanha} itens={itensAgenda} googleIndisponivel={googleIndisponivel} compacta={verFoodTruck && !OUTROS_MODULOS_NO_INICIO} />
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

    </div>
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
