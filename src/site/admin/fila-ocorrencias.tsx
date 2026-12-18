import { filaOcorrencias, ROTULOS_CATEGORIA, ROTULOS_TIPO } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import type { Contexto } from '@/src/autorizacao/permissoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';

const ROTULO_ESTADO: Record<string, string> = { recebido: 'Recebido', em_analise: 'Em análise', respondido: 'Respondido' };

/** Fila de reclamações, sugestões e pedidos de serviço dos moradores, com resposta. Exige ocorrencias.administrar (validado no serviço). */
export async function FilaOcorrenciasMoradores({ ctx, responder }: { ctx: Contexto; responder: (fd: FormData) => Promise<void> }) {
  const fila = await filaOcorrencias(obterPool(), ctx);
  return (
    <section className="perfis-bloco" id="ocorrencias-moradores" aria-label="Reclamações, sugestões e pedidos dos moradores">
      <header className="perfis-faixa"><span>Reclamações, sugestões e pedidos dos moradores ({fila.length})</span></header>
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
              <form action={responder} className="perfis-conteudo">
                <input type="hidden" name="id" value={p.id} />
                <label>Resposta<textarea name="resposta" required maxLength={3000} rows={3} /></label>
                <button type="submit" className="botao">Registrar resposta</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
