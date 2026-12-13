import { redirect } from 'next/navigation';
import { meusComunicadosSaida } from '@/src/servicos/servico';
import { minhasUnidades } from '@/src/cadastro/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { registrarSaidaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicado de saída · Portal do morador' };

const ESTADOS: Record<string, string> = {
  aguardando_validacao: 'Aguardando validação',
  validado: 'Validado',
  recusado: 'Recusado',
};

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/saida');
  await exigirAcessoPortal(sessao);
  const pool = obterPool();
  let vinculos;
  let pedidos;
  try {
    vinculos = await minhasUnidades(pool, sessao.ctx);
    pedidos = await meusComunicadosSaida(pool, sessao.ctx);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso aos serviços do portal.</p>;
    throw erro;
  }
  const { ok, erro } = await searchParams;
  const amanha = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Comunicado de saída</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Novo comunicado">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /></svg>
          <span>Informe a data em que você deixa a unidade. A administração valida o pedido. Sua ocupação só muda depois da validação.</span>
        </header>
        <div className="perfis-conteudo">
          {vinculos.length === 0 ? (
            <p>Nenhuma unidade vinculada à sua conta.</p>
          ) : (
            <form action={registrarSaidaAcao}>
              <p>
                <label>Unidade<br />
                  <select name="vinculoId" required>
                    {vinculos.map((v) => (
                      <option key={v.vinculoId} value={v.vinculoId}>{v.unidade.identificador} ({v.tipo})</option>
                    ))}
                  </select>
                </label>
              </p>
              <p><label>Data de saída<br /><input name="dataSaida" type="date" required min={amanha} /></label></p>
              <button className="botao" type="submit">Registrar comunicado</button>
            </form>
          )}
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="meus">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          <span id="meus">Meus pedidos</span>
        </header>
        {pedidos.length === 0 && <p className="perfis-vazio">Nenhum pedido registrado.</p>}
        <ul className="perfis-lista">
          {pedidos.map((p) => (
            <li key={p.protocolo} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{p.protocolo}</span>
                <span className="perfis-papel">Saída em {p.data_saida} · {ESTADOS[p.estado]}</span>
                {p.motivo_recusa && <span className="perfis-data">Motivo: {p.motivo_recusa}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
