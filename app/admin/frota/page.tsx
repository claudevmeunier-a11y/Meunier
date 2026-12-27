import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFrota, lancamentosDoVeiculo } from '@/src/frota/servico';
import { montarPainel, resultadoLiquido, type Mes } from '@/src/frota/painel';
import { importarDrivvoAcao } from './acoes';
import { ImportacaoDrivvo } from './importacao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Controle de frota · Administração' };

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const dataBr = (d: string) => d.split('-').reverse().join('/');
const mesBr = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`;
const SERIES = [['abastecimento', 'Abastecimento'], ['despesa', 'Despesa'], ['servico', 'Serviço']] as const;

function Cartao({ titulo, total, detalhes }: { titulo: string; total: string; detalhes: [string, string][] }) {
  return (
    <section className="perfis-bloco frota-cartao">
      <header className="perfis-faixa"><h2>{titulo}</h2></header>
      <div className="perfis-corpo">
        <span className="perfis-papel">Total</span>
        <p className="frota-total">{total}</p>
        <dl className="frota-detalhes">
          {detalhes.map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

function Grafico({ meses }: { meses: Mes[] }) {
  const maior = Math.max(...meses.map((m) => m.abastecimento + m.despesa + m.servico), 1);
  return (
    <section className="perfis-bloco" aria-labelledby="frota-grafico">
      <header className="perfis-faixa"><h2 id="frota-grafico">Gráfico de custos</h2></header>
      <div className="perfis-corpo">
        <p className="perfis-papel">Maior mês: {reais(maior)}</p>
        <ol className="frota-grafico">
          {meses.map((m) => {
            const texto = `${mesBr(m.mes)}: ${SERIES.filter(([s]) => m[s]).map(([s, r]) => `${r} ${reais(m[s])}`).join(', ')}`;
            return (
              <li key={m.mes} title={texto} aria-label={texto}>
                <span className="frota-barra">
                  {SERIES.map(([s]) => <span key={s} className={`frota-${s}`} style={{ height: `${(m[s] / maior) * 100}%` }} />)}
                </span>
                <span className="frota-mes">{m.mes.slice(5)}/{m.mes.slice(2, 4)}</span>
              </li>
            );
          })}
        </ol>
        <ul className="frota-legenda">
          {SERIES.map(([s, r]) => <li key={s}><span className={`frota-${s}`} aria-hidden="true" />{r}</li>)}
        </ul>
      </div>
    </section>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ veiculo?: string; ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('frota.ver')) return <p role="alert">Sua conta não tem permissão para o controle de frota.</p>;
  const { veiculo, ok, erro } = await searchParams;
  const frota = await listarFrota(pool, ctx);
  const escolhido = frota.find((v) => v.id === veiculo) ?? frota[0];
  const painel = escolhido ? montarPainel(await lancamentosDoVeiculo(pool, ctx, escolhido.id)) : null;
  const unidade = escolhido?.medidor ?? 'km';
  const liquido = painel ? resultadoLiquido(painel) : null;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Controle de frota</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {!escolhido && <section className="perfis-bloco"><p className="perfis-vazio">Nenhum veículo cadastrado. {permissoes.has('frota.gerenciar') ? 'Importe o histórico completo do Drivvo para começar.' : 'Aguarde a importação pela administração.'}</p></section>}

      {permissoes.has('frota.gerenciar') && <ImportacaoDrivvo action={importarDrivvoAcao} abrir={!escolhido || Boolean(erro)} />}

      {escolhido && painel && liquido && (
        <>
          <form method="get" action="/admin/frota" className="perfis-bloco">
            <header className="perfis-faixa"><h2>Veículo e período do histórico</h2></header>
            <div className="perfis-corpo">
              <div className="frota-seletor">
                <label className="perfis-campo" htmlFor="frota-veiculo"><span className="perfis-campo-rotulo">Veículo</span>
                  <select id="frota-veiculo" name="veiculo" defaultValue={escolhido.id}>
                    {frota.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
                  </select>
                </label>
                <button type="submit" className="botao">Ver painel</button>
              </div>
              <p className="perfis-papel frota-periodo">{[escolhido.modelo, escolhido.placa, unidade === 'h' ? 'Horas' : 'Quilômetros'].filter(Boolean).join(' · ')}</p>
              <p className="perfis-papel frota-periodo"><strong>{painel.registros} registros</strong>{painel.inicio && painel.fim && ` · ${dataBr(painel.inicio)} a ${dataBr(painel.fim)}`}</p>
            </div>
          </form>

          <div className="frota-grade">
            <Cartao titulo={liquido.titulo} total={reais(liquido.total)} detalhes={[['Por dia', reais(liquido.porDia)], [`Por ${unidade}`, reais(liquido.porMedida)]]} />
            <Cartao titulo={unidade === 'h' ? 'Horas de uso' : 'Distância'} total={`${numero(painel.distancia)} ${unidade}`} detalhes={[['Média diária', `${numero(painel.mediaDiaria)} ${unidade}`]]} />
            <Cartao titulo="Custo" total={reais(painel.custo)} detalhes={[['Por dia', reais(painel.custoPorDia)], [`Por ${unidade}`, reais(painel.custoPorMedida)]]} />
            <Cartao titulo="Receita" total={reais(painel.receita)} detalhes={[['Por dia', reais(painel.receitaPorDia)], [`Por ${unidade}`, reais(painel.receitaPorMedida)]]} />
          </div>

          {painel.meses.length > 0 && <Grafico meses={painel.meses} />}
        </>
      )}

    </div>
  );
}
