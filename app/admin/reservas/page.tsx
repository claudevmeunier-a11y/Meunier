import { listarEspacos, pedidosPendentes, type Espaco } from '@/src/reservas/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { atualizarEspacoAcao, criarEspacoAcao, decidirReservaAcao, enviarFotoAcao, enviarRegrasAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Painel de controle · Reservas' };

function Campos({ e }: { e?: Espaco }) {
  return (
    <>
      <p><label>Nome do espaço<br /><input name="nome" required maxLength={80} defaultValue={e?.nome ?? ''} /></label></p>
      <p><label>Descrição<br /><textarea name="descricao" maxLength={1000} rows={3} defaultValue={e?.descricao ?? ''} /></label></p>
      <p><label>Aprovação<br />
        <select name="aprovacao" defaultValue={e?.aprovacao ?? 'aprovacao'}>
          <option value="automatica">Automática</option>
          <option value="aprovacao">Requer aprovação</option>
        </select>
      </label></p>
      <p><label>Capacidade (pessoas)<br /><input name="capacidade" type="number" min={1} max={500} defaultValue={e?.capacidade ?? ''} /></label></p>
      <p><label>Valor (R$, vazio = gratuito)<br /><input name="preco" type="number" min={0} step="0.01" defaultValue={e?.preco ?? ''} /></label></p>
      <p><label>Duração por reserva<br />
        <select name="duracaoMinutos" defaultValue={String(e?.duracaoMinutos ?? 60)}>
          <option value="30">30 min</option>
          <option value="60">1 hora</option>
          <option value="90">1h30</option>
          <option value="120">2 horas</option>
        </select>
      </label></p>
      <p><label>Mobiliado<br />
        <select name="mobiliado" defaultValue={e?.mobiliado ? 'sim' : 'nao'}><option value="nao">Não</option><option value="sim">Sim</option></select>
      </label></p>
      <p><label>Funcionamento: das<br /><input name="funcionamentoInicio" type="number" min={0} max={23} defaultValue={e?.funcionamentoInicio ?? 8} /></label>
        {' '}às <input name="funcionamentoFim" type="number" min={1} max={24} defaultValue={e?.funcionamentoFim ?? 22} /> h</p>
    </>
  );
}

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
        <h1>Painel de controle · Reservas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="cartao" aria-labelledby="pedidos-titulo">
        <h2 id="pedidos-titulo">Pedidos aguardando aprovação ({pendentes.length})</h2>
        {pendentes.length === 0 ? <p>Nenhum pedido pendente.</p> : (
          <ul className="reservas-lista">
            {pendentes.map((p) => (
              <li key={p.id} className="reservas-minha">
                <span>{p.espaco} · {p.data.split('-').reverse().join('/')} · {String(p.hora).padStart(2, '0')}:00 · {p.solicitante}</span>
                <form action={decidirReservaAcao} className="reservas-acoes">
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" name="decisao" value="aprovar" className="botao-verde">Aprovar</button>
                  <button type="submit" name="decisao" value="recusar" className="botao-perigo">Recusar</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {espacos.map((e) => (
        <section key={e.id} className="cartao" aria-labelledby={`esp-${e.id}`}>
          <h2 id={`esp-${e.id}`}>{e.nome}</h2>
          <form action={atualizarEspacoAcao}>
            <input type="hidden" name="id" value={e.id} />
            <Campos e={e} />
            <button type="submit" className="botao-verde">Salvar configurações</button>
          </form>
          <form action={enviarRegrasAcao} className="perfis-conteudo" encType="multipart/form-data">
            <input type="hidden" name="id" value={e.id} />
            <p><strong>Regras de uso (PDF, até 5 MB):</strong> {e.temRegras ? 'anexado' : 'não anexado'}</p>
            <p><input type="file" name="arquivo" accept="application/pdf" required /></p>
            <button type="submit" className="botao-discreto">Anexar PDF</button>
          </form>
          <form action={enviarFotoAcao} className="perfis-conteudo" encType="multipart/form-data">
            <input type="hidden" name="id" value={e.id} />
            <p><strong>Foto da área (JPEG, PNG ou WebP, até 5 MB):</strong> {e.temFoto ? 'anexada' : 'não anexada'}</p>
            <p><input type="file" name="foto" accept="image/jpeg,image/png,image/webp" required /></p>
            <button type="submit" className="botao-discreto">Anexar foto</button>
          </form>
        </section>
      ))}

      <section className="cartao" aria-labelledby="novo-titulo">
        <h2 id="novo-titulo">Cadastrar espaço</h2>
        <form action={criarEspacoAcao}>
          <Campos />
          <button className="botao-verde" type="submit">Cadastrar espaço</button>
        </form>
      </section>
    </div>
  );
}
