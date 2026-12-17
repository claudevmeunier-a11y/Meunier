import { ErroAutorizacao } from '@/src/nucleo/erros';
import { filaOcorrencias, ROTULOS_CATEGORIA, ROTULOS_TIPO } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { responderAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Serviços online · Administração' };

const ROTULO_ESTADO: Record<string, string> = { recebido: 'Recebido', em_analise: 'Em análise', respondido: 'Respondido' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  let fila;
  try {
    fila = await filaOcorrencias(obterPool(), ctx);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem permissão para analisar os pedidos.</p>;
    throw e;
  }

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Pedidos dos moradores</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Fila de pedidos">
        <header className="perfis-faixa"><span>Fila ({fila.length})</span></header>
        {fila.length === 0 && <p className="perfis-vazio">Nenhum pedido registrado.</p>}
        <ul className="perfis-lista">
          {fila.map((p) => (
            <li className="perfis-linha" key={p.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{p.protocolo} · {p.titulo}</span>
                <span className="perfis-papel">{ROTULOS_TIPO[p.tipo]} · {ROTULOS_CATEGORIA[p.categoria]} · {ROTULO_ESTADO[p.estado]}</span>
                <span className="perfis-data">Registrado em {p.criadoEm.split('-').reverse().join('/')}{p.autor ? ` por ${p.autor}` : ''}</span>
                <span className="perfis-papel perfis-texto-linhas">{p.descricao}</span>
                {p.anexoNome && (ehPdf(p.anexoNome)
                  ? <BotaoVisualizarDocumento className="dv-link" doc={{ url: `/portal/servicos/anexo/${p.id}?modo=visualizar`, urlDownload: `/portal/servicos/anexo/${p.id}`, nome: p.anexoNome, categoria: 'Anexo do pedido', permitirImpressao: true }}>Ver anexo</BotaoVisualizarDocumento>
                  : <a href={`/portal/servicos/anexo/${p.id}`}>Ver anexo</a>)}
                {p.resposta && <span className="perfis-papel">Resposta: {p.resposta}</span>}
                <form action={responderAcao} className="perfis-conteudo">
                  <input type="hidden" name="id" value={p.id} />
                  <label>Resposta<textarea name="resposta" required maxLength={3000} rows={3} /></label>
                  <button type="submit" className="botao">Registrar resposta</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
