import { redirect } from 'next/navigation';
import { meusComunicadosSaida } from '@/src/servicos/servico';
import { minhasUnidades } from '@/src/cadastro/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { registrarSaidaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicado de saída · Portal do morador' };

const ESTADOS: Record<string, string> = {
  aguardando_validacao: 'Aguardando validação',
  validado: 'Validado',
  recusado: 'Recusado',
};

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/saida');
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
    <>
      <h1>Comunicado de saída</h1>
      <p>Informe a data em que você deixa a unidade. A administração valida o pedido. Sua ocupação só muda depois da validação.</p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      {vinculos.length === 0 ? (
        <p>Nenhuma unidade vinculada à sua conta.</p>
      ) : (
        <form action={registrarSaidaAcao} className="cartao">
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

      <section aria-labelledby="meus">
        <h2 id="meus">Meus pedidos</h2>
        {pedidos.length === 0 && <p>Nenhum pedido registrado.</p>}
        {pedidos.map((p) => (
          <article className="cartao" key={p.protocolo}>
            <p><strong>{p.protocolo}</strong> · saída em {p.data_saida} · {ESTADOS[p.estado]}</p>
            {p.motivo_recusa && <p>Motivo: {p.motivo_recusa}</p>}
          </article>
        ))}
      </section>
    </>
  );
}
