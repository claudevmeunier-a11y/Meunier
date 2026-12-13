import { listarEspacos, pedidosPendentes } from '@/src/reservas/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { criarEspacoAcao, decidirReservaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reservas · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('reservas.gerenciar')) return <p role="alert">Sua conta não tem permissão para gerenciar reservas.</p>;
  const { ok, erro } = await searchParams;
  const espacos = await listarEspacos(pool, ctx);
  const pendentes = await pedidosPendentes(pool, ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Reservas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="pedidos-titulo">
        <header className="perfis-faixa"><span id="pedidos-titulo">Pedidos aguardando aprovação ({pendentes.length})</span></header>
        {pendentes.length === 0 ? <p>Nenhum pedido pendente.</p> : (
          <ul>
            {pendentes.map((p) => (
              <li key={p.id}>
                <strong>{p.espaco}</strong> · {p.data.split('-').reverse().join('/')} · {String(p.hora).padStart(2, '0')}:00 · {p.solicitante}
                <form action={decidirReservaAcao}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" name="decisao" value="aprovar" className="botao-verde">Aprovar</button>
                  <button type="submit" name="decisao" value="recusar" className="botao-perigo">Recusar</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="perfis-bloco" aria-labelledby="espacos-titulo">
        <header className="perfis-faixa"><span id="espacos-titulo">Espaços para reserva</span></header>
        <ul>{espacos.map((e) => <li key={e.id}>{e.nome} · {e.aprovacao === 'automatica' ? 'automática' : 'requer aprovação'}</li>)}</ul>
        <form action={criarEspacoAcao} className="perfis-conteudo">
          <p><label>Nome do espaço<br /><input name="nome" required maxLength={80} placeholder="Ex.: Salão de festas" /></label></p>
          <p><label>Descrição<br /><textarea name="descricao" maxLength={1000} rows={3} /></label></p>
          <p><label>Aprovação<br />
            <select name="aprovacao" defaultValue="aprovacao">
              <option value="automatica">Automática</option>
              <option value="aprovacao">Requer aprovação</option>
            </select>
          </label></p>
          <p><label>Capacidade (pessoas)<br /><input name="capacidade" type="number" min={1} max={500} /></label></p>
          <p><label>Duração por reserva<br />
            <select name="duracaoMinutos" defaultValue="60">
              <option value="30">30 min</option>
              <option value="60">1 hora</option>
              <option value="90">1h30</option>
              <option value="120">2 horas</option>
            </select>
          </label></p>
          <p><label>Mobiliado<br />
            <select name="mobiliado" defaultValue="nao"><option value="nao">Não</option><option value="sim">Sim</option></select>
          </label></p>
          <p><label>Funcionamento: das<br /><input name="funcionamentoInicio" type="number" min={0} max={23} defaultValue={8} /></label>
            {' '}às <input name="funcionamentoFim" type="number" min={1} max={24} defaultValue={22} /> h</p>
          <button className="botao-verde" type="submit">Cadastrar espaço</button>
        </form>
      </section>
    </div>
  );
}
