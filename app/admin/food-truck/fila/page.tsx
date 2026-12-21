import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { ROTULO_TIPO_MOVIMENTO } from './rotulos';
import { cancelarInscricaoFilaAcao, encerrarFilaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fila de espera · Food Truck · Administração' };

const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };
const ROTULO_ESTADO: Record<string, string> = { aguardando: 'Aguardando disponibilidade', convocada: 'Vaga liberada · aguardando confirmação' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para gerenciar a fila do Food Truck.</p>;
  const { ok, erro, mes: mesPedido } = await searchParams;
  const mes = mesPedido && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(mesPedido) ? mesPedido : undefined;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const { config, resumos, inscricoes, historico } = await painelFilaAdmin(pool, ctx, hoje, mes);

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Fila de espera</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fila" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <form className="lista-busca ft-filtros" action="/admin/food-truck/fila" role="search">
        <label>Mês da data pretendida<input type="month" name="mes" defaultValue={mes ?? ''} /></label>
        <div className="ft-filtros-acoes">
          <button type="submit" className="botao">Filtrar</button>
          {mes && <a className="botao botao-secundario" href="/admin/food-truck/fila">Limpar</a>}
        </div>
      </form>
      {mes && <p className="ft-param-nota">Período: {mes.slice(5)}/{mes.slice(0, 4)}. Registros de datas passadas são exibidos somente para consulta.</p>}

      {!config.ativa && <p className="perfis-aviso" role="status">A fila de espera está desativada na <a href="/admin/food-truck/parametrizacao">parametrização</a>.</p>}

      <section className="painel-cartao" aria-labelledby="ativas-fila">
        <header className="painel-faixa">
          <h2 id="ativas-fila">Inscrições ativas</h2><span className="painel-faixa-acao">{inscricoes.length} {inscricoes.length === 1 ? 'inscrição' : 'inscrições'}</span>
        </header>
        {inscricoes.length === 0 ? <p className="perfis-vazio">Nenhuma inscrição ativa.</p> : (
          <div className="ft-tabela-rolagem"><table className="painel-tabela">
            <thead><tr><th scope="col">Data pretendida</th><th scope="col">Food Truck</th><th scope="col">Posição</th><th scope="col">Situação</th><th scope="col">Ingresso</th><th scope="col">Convocações</th><th scope="col"><span className="sr-only">Ação</span></th></tr></thead>
            <tbody>
              {inscricoes.map((i) => (
                <tr key={i.id}>
                  <td data-rotulo="Data pretendida"><strong>{i.data.split('-').reverse().join('/')}</strong><small>{ROTULO[i.categoria]}</small></td>
                  <td data-rotulo="Food Truck">{i.nome}<small>{i.protocolo || 'Sem protocolo'}</small></td>
                  <td data-rotulo="Posição">{i.posicao !== null ? `${i.posicao}ª` : 'Vaga reservada'}</td>
                  <td data-rotulo="Situação"><span className={`status ${i.estado === 'convocada' ? 'status-andamento' : 'status-info'}`}>{ROTULO_ESTADO[i.estado]}</span>{i.prazo && <small>Confirmar até {i.prazo}</small>}</td>
                  <td data-rotulo="Ingresso">{i.ingresso}</td>
                  <td data-rotulo="Convocações">{i.convocacoes}</td>
                  <td>
                    {i.data >= hoje ? <details className="ft-fila-cancelar">
                      <summary>Cancelar</summary>
                      <form action={cancelarInscricaoFilaAcao}>
                        <input type="hidden" name="id" value={i.id} />
                        <label>Justificativa<input name="justificativa" required minLength={10} maxLength={500} /></label>
                        <button className="botao botao-perigo" type="submit">Confirmar cancelamento</button>
                      </form>
                    </details> : <small>Data passada · consulta</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className="painel-cartao" aria-labelledby="filas-fila">
        <header className="painel-faixa"><h2 id="filas-fila">Resumo por data e categoria</h2></header>
        {resumos.length === 0 ? <p className="perfis-vazio">{mes ? 'Nenhuma inscrição no mês selecionado.' : 'Nenhuma inscrição a partir de hoje.'}</p> : (
          <div className="ft-tabela-rolagem"><table className="painel-tabela">
            <thead><tr><th scope="col">Data</th><th scope="col">Aguardando</th><th scope="col">Convocadas</th><th scope="col">Aceitas</th><th scope="col">Recusadas</th><th scope="col">Expiradas</th><th scope="col">Desistências</th><th scope="col">Encerradas</th></tr></thead>
            <tbody>
              {resumos.map((r) => (
                <tr key={`${r.data}-${r.categoria}`}>
                  <td data-rotulo="Data"><strong>{r.data.split('-').reverse().join('/')}</strong><small>{ROTULO[r.categoria]}</small></td>
                  <td data-rotulo="Aguardando">{r.aguardando}</td><td data-rotulo="Convocadas">{r.convocadas}</td><td data-rotulo="Aceitas">{r.aceitas}</td>
                  <td data-rotulo="Recusadas">{r.recusadas}</td><td data-rotulo="Expiradas">{r.expiradas}</td><td data-rotulo="Desistências">{r.desistencias}</td><td data-rotulo="Encerradas">{r.encerradas}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className="painel-cartao" aria-labelledby="historico-fila">
        <header className="painel-faixa"><h2 id="historico-fila">Histórico de movimentações</h2><span className="painel-faixa-acao">Últimas 100</span></header>
        {historico.length === 0 ? <p className="perfis-vazio">Nenhuma movimentação registrada.</p> : (
          <div className="ft-tabela-rolagem"><table className="painel-tabela">
            <thead><tr><th scope="col">Quando</th><th scope="col">Movimentação</th><th scope="col">Data pretendida</th><th scope="col">Protocolo</th><th scope="col">Detalhe</th></tr></thead>
            <tbody>
              {historico.map((h, i) => (
                <tr key={i}>
                  <td data-rotulo="Quando">{h.criadoEm}</td>
                  <td data-rotulo="Movimentação">{ROTULO_TIPO_MOVIMENTO[h.tipo] ?? h.tipo}</td>
                  <td data-rotulo="Data pretendida">{h.data.split('-').reverse().join('/')} · {ROTULO[h.categoria]}</td>
                  <td data-rotulo="Protocolo">{h.protocolo ?? '—'}</td>
                  <td data-rotulo="Detalhe">{h.detalhe ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className="painel-cartao" aria-labelledby="encerrar-fila">
        <header className="painel-faixa"><h2 id="encerrar-fila">Encerrar fila de uma data</h2></header>
        <div className="ft-central-corpo">
          <form action={encerrarFilaAcao} className="ft-param-form">
            <div className="ft-param-linha">
              <label>Data<input name="data" type="date" required min={hoje} /></label>
              <label>Categoria
                <select name="categoria" required>
                  <option value="salgado">Salgado</option>
                  <option value="doce">Doce</option>
                  <option value="livre">Diversos</option>
                </select>
              </label>
            </div>
            <label>Justificativa<textarea name="justificativa" required minLength={10} maxLength={500} rows={3} /></label>
            <BotaoConfirmar className="botao botao-perigo" mensagem="Encerrar a fila desta data e categoria? Todas as inscrições ativas serão encerradas.">Encerrar fila</BotaoConfirmar>
          </form>
        </div>
      </section>
    </div>
  );
}
