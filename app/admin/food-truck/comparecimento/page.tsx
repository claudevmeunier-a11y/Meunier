import Link from 'next/link';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarVisitasAdmin, type SituacaoVisita } from '@/src/servicos/food_truck_visitas';
import { JANELA_FALTAS_DIAS } from '@/src/servicos/food_truck_central';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { SITUACAO_ACOMPANHAMENTO, TabelaVisitasFoodTruck } from '@/src/site/admin/tabela_visitas_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comparecimento · Food Truck · Administração' };

/** Grupos do acompanhamento de comparecimento, na ordem do fluxo da visita. */
const GRUPOS: SituacaoVisita[] = ['aguardando', 'confirmada', 'agendada', 'falta', 'realizada', 'cancelada'];

export default async function Pagina({ searchParams }: { searchParams: Promise<{ situacao?: string; ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const sp = await searchParams;
  const situacao: SituacaoVisita = (GRUPOS as string[]).includes(sp.situacao ?? '') ? (sp.situacao as SituacaoVisita) : 'aguardando';
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const { itens, contagem, limitado } = await listarVisitasAdmin(pool, ctx, hoje, { situacao });
  const retorno = `/admin/food-truck/comparecimento?situacao=${situacao}`;

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Comparecimento</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="comparecimento" />
      {sp.ok && <p role="status" className="perfis-aviso">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{sp.erro}</p>}

      <nav className="ft-grupos" aria-label="Situação das visitas">
        {GRUPOS.map((g) => (
          <Link key={g} href={`/admin/food-truck/comparecimento?situacao=${g}`} className={`ft-grupo${g === 'aguardando' && contagem[g] ? ' ft-grupo-alerta' : ''}`} aria-current={g === situacao ? 'page' : undefined}>
            <strong>{contagem[g]}</strong><span>{SITUACAO_ACOMPANHAMENTO[g].rotulo}</span>
          </Link>
        ))}
      </nav>

      <p className="ft-param-nota">
        {situacao === 'aguardando'
          ? `Visitas confirmadas cuja data já chegou, nos últimos ${JANELA_FALTAS_DIAS} dias. Registre a falta quando o fornecedor não tiver comparecido; o sistema não marca falta automaticamente.`
          : situacao === 'realizada'
            ? `Visitas confirmadas há mais de ${JANELA_FALTAS_DIAS} dias sem falta registrada. O sistema ainda não registra presença.`
            : 'Selecione um grupo para ver as visitas correspondentes.'}
      </p>

      <section className="painel-cartao" aria-labelledby="lista-comp">
        <header className="painel-faixa"><h2 id="lista-comp">{SITUACAO_ACOMPANHAMENTO[situacao].rotulo}</h2><span className="painel-faixa-acao">{contagem[situacao]}</span></header>
        {itens.length === 0 ? <p className="perfis-vazio">Nenhuma visita nesta situação.</p> : <TabelaVisitasFoodTruck itens={itens} retorno={retorno} />}
        {limitado && <p className="ft-param-nota ft-limite">Mostrando as 300 mais recentes. Use o Histórico para filtrar por período.</p>}
      </section>
    </div>
  );
}
