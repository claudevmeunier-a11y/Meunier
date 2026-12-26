import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { ETAPAS_OBRA, listarProcessosObra } from '@/src/obras/processos';
import { exigirAdministracao } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Processos de obra · Administração' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  let lista;
  try {
    lista = await listarProcessosObra(obterPool(), ctx, 'setores');
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para os processos de obra.</p>;
    throw e;
  }
  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Processos de obra</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><a className="botao" href="/admin/projetos/fiscalizacao">Fiscalização de obras</a></p>
      <section className="perfis-bloco" aria-label="Processos">
        <header className="perfis-faixa"><span>Processos ({lista.length})</span></header>
        {lista.length === 0 && <p className="perfis-vazio">Nenhum processo.</p>}
        <ul className="perfis-lista">
          {lista.map((p) => (
            <li className="perfis-linha" key={p.id}>
              <div className="perfis-dados">
                <span className="perfis-nome"><a href={`/admin/projetos/processos/${p.id}`}>{p.titulo}</a></span>
                <span className="perfis-papel">{ETAPAS_OBRA[p.etapa]} · há {p.diasNaEtapa} dia(s){p.temArt ? '' : ' · sem ART/RRT'}</span>
                <span className="perfis-data">{p.protocolo} · {p.unidade} · {p.criadoEm}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
