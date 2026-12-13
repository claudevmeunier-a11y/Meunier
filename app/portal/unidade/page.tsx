import { notFound } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { minhaFicha, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { CamposFicha } from '@/src/site/campos-ficha';
import { solicitarItemAcao, solicitarSaidaAcao } from '../acoes-ficha';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha unidade · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  await exigirAcessoPortal(sessao);

  let unidades;
  let fichas: Record<string, Awaited<ReturnType<typeof minhaFicha>>> = {};
  try {
    unidades = await minhasUnidades(obterPool(), sessao.ctx);
    for (const v of unidades) fichas[v.unidade.id] = await minhaFicha(obterPool(), sessao.ctx, v.unidade.id);
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) {
      return <p role="alert">Sua conta ainda não tem acesso ao portal. Fale com a administração.</p>;
    }
    throw erro;
  }

  const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Minha unidade</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco portal-bloco" aria-labelledby="unidade">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>
          <h2 id="unidade">Minha unidade</h2>
        </header>
        {unidades.length === 0 && <p className="perfis-corpo">Nenhuma unidade vinculada à sua conta. Fale com a administração.</p>}
        {unidades.map((v) => (
          <div className="perfis-corpo" key={v.vinculoId}>
            <div className="perfis-dados">
              <span className="perfis-nome">{v.unidade.identificador}</span>
              <span className="perfis-papel">
                {v.unidade.tipo}
                {v.unidade.agrupamento ? ` · ${v.unidade.agrupamento}` : ''}
                {v.unidade.numero ? ` · nº ${v.unidade.numero}` : ''}
              </span>
              <span className="perfis-data">Vínculo: {v.tipo}</span>
            </div>
            {(fichas[v.unidade.id] ?? []).length === 0 && <p>Nenhum item cadastrado.</p>}
            <ul className="perfis-lista">
              {(fichas[v.unidade.id] ?? []).map((i) => (
                <li className="perfis-linha" key={i.id}>
                  <span>
                    {ROTULOS_CATEGORIA[i.categoria]}: {Object.values(i.dados).join(' · ')}
                    {i.estado === 'pendente' ? ' (aguardando validação)' : ''}
                    {i.saidaSolicitadaEm ? ' (saída solicitada)' : ''}
                  </span>
                  {i.estado === 'validado' && !i.saidaSolicitadaEm && (
                    <form action={solicitarSaidaAcao}>
                      <input type="hidden" name="itemId" value={i.id} />
                      <button className="botao" type="submit">Pedir saída</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <details>
              <summary>Incluir pessoa, pet ou veículo</summary>
              <form action={solicitarItemAcao} className="perfis-form">
                <input type="hidden" name="unidadeId" value={v.unidade.id} />
                <CamposFicha />
                <button className="perfis-cadastrar" type="submit">Enviar para validação</button>
              </form>
            </details>
          </div>
        ))}
      </section>
    </div>
  );
}
