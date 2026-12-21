import Link from 'next/link';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarVisitasAdmin, SITUACOES_VISITA, type FiltrosVisitas, type SituacaoVisita } from '@/src/servicos/food_truck_visitas';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { SITUACAO_ACOMPANHAMENTO, TabelaVisitasFoodTruck } from '@/src/site/admin/tabela_visitas_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Histórico de visitas · Food Truck · Administração' };

type Busca = { de?: string; ate?: string; q?: string; categoria?: string; situacao?: string; reserva?: string; ok?: string; erro?: string };
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export default async function Pagina({ searchParams }: { searchParams: Promise<Busca> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const b = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const filtros: FiltrosVisitas = {
    de: DATA.test(b.de ?? '') ? b.de : undefined,
    ate: DATA.test(b.ate ?? '') ? b.ate : undefined,
    busca: b.q?.slice(0, 100) || undefined,
    categoria: ['salgado', 'doce', 'livre'].includes(b.categoria ?? '') ? (b.categoria as FiltrosVisitas['categoria']) : undefined,
    reserva: b.reserva === 'agendada' || b.reserva === 'confirmada' ? b.reserva : undefined,
    situacao: (SITUACOES_VISITA as readonly string[]).includes(b.situacao ?? '') ? (b.situacao as SituacaoVisita) : undefined,
  };
  const { itens, contagem, limitado } = await listarVisitasAdmin(pool, ctx, hoje, filtros);
  const filtrado = Object.values(filtros).some(Boolean);
  const qs = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v).map(([k, v]) => [k === 'busca' ? 'q' : k, String(v)])).toString();
  const total = filtros.situacao ? contagem[filtros.situacao] : Object.values(contagem).reduce((t, n) => t + n, 0);

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>{filtros.situacao === 'cancelada' ? 'Agendamentos cancelados' : 'Histórico de visitas'}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual={filtros.situacao === 'cancelada' ? 'cancelados' : 'historico'} />
      {b.ok && <p role="status" className="perfis-aviso">{b.ok}</p>}
      {b.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{b.erro}</p>}

      <form className="lista-busca ft-filtros" action="/admin/food-truck/historico" role="search">
        <label>De<input name="de" type="date" defaultValue={filtros.de ?? ''} /></label>
        <label>Até<input name="ate" type="date" defaultValue={filtros.ate ?? ''} /></label>
        <label>Fornecedor<input name="q" type="search" maxLength={100} defaultValue={filtros.busca ?? ''} /></label>
        <label>Categoria
          <select name="categoria" defaultValue={filtros.categoria ?? ''}>
            <option value="">Todas</option><option value="salgado">Salgado</option><option value="doce">Doce</option><option value="livre">Diversos</option>
          </select>
        </label>
        <label>Estado da reserva
          <select name="reserva" defaultValue={filtros.reserva ?? ''}>
            <option value="">Todos</option>
            <option value="agendada">Aguardando confirmação</option>
            <option value="confirmada">Confirmada pelo fornecedor</option>
          </select>
        </label>
        <label>Situação
          <select name="situacao" defaultValue={filtros.situacao ?? ''}>
            <option value="">Todas</option>
            {SITUACOES_VISITA.map((s) => <option key={s} value={s}>{SITUACAO_ACOMPANHAMENTO[s].rotulo}</option>)}
          </select>
        </label>
        <div className="ft-filtros-acoes">
          <button type="submit" className="botao">Filtrar</button>
          {filtrado && <Link className="botao botao-secundario" href="/admin/food-truck/historico">Limpar</Link>}
        </div>
      </form>

      <section className="painel-cartao" aria-labelledby="lista-hist">
        <header className="painel-faixa"><h2 id="lista-hist">Visitas</h2><span className="painel-faixa-acao">{total} {total === 1 ? 'visita' : 'visitas'}</span></header>
        {itens.length === 0 ? <p className="perfis-vazio">{filtrado ? 'Nenhuma visita com esses filtros.' : 'Nenhuma visita registrada.'}</p> : <TabelaVisitasFoodTruck itens={itens} retorno={`/admin/food-truck/historico${qs ? `?${qs}` : ''}`} />}
        {limitado && <p className="ft-param-nota ft-limite">Mostrando as 300 mais recentes. Refine o período para ver as demais.</p>}
      </section>
    </div>
  );
}
