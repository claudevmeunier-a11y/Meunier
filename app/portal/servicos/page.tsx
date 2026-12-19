import { redirect } from 'next/navigation';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { ehResponsavelDeUnidade, meusPedidos, ROTULOS_CATEGORIA, ROTULOS_TIPO, CATEGORIAS_OCORRENCIA, TIPOS_OCORRENCIA } from '@/src/ocorrencias/servico';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { registrarAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Serviços online · Golden Park Ecolazer Residence' };

const ROTULO_ESTADO: Record<string, string> = { recebido: 'Recebido', em_analise: 'Em análise', respondido: 'Respondido' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/servicos');
  await exigirAcessoPortal(sessao);
  const { ok, erro } = await searchParams;
  let pedidos;
  let responsavel = false;
  try {
    pedidos = await meusPedidos(obterPool(), sessao.ctx);
    responsavel = await ehResponsavelDeUnidade(obterPool(), sessao.ctx);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso aos serviços online.</p>;
    throw e;
  }

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Serviços online</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {!responsavel && (
        <p role="status" className="perfis-aviso">Só o responsável da unidade pode abrir reclamações, sugestões ou pedidos de serviço.</p>
      )}
      {responsavel && (
      <section className="perfis-bloco" aria-label="Novo pedido">
        <header className="perfis-faixa"><span>Novo pedido</span></header>
        <form action={registrarAcao} encType="multipart/form-data" className="perfis-conteudo">
          <label>Tipo
            <select name="tipo" defaultValue="reclamacao">
              {TIPOS_OCORRENCIA.map((t) => <option key={t} value={t}>{ROTULOS_TIPO[t]}</option>)}
            </select>
          </label>
          <label>Assunto
            <select name="categoria" defaultValue="outros">
              {CATEGORIAS_OCORRENCIA.map((c) => <option key={c} value={c}>{ROTULOS_CATEGORIA[c]}</option>)}
            </select>
          </label>
          <label>Título<input name="titulo" required maxLength={200} /></label>
          <label>Descrição<textarea name="descricao" required maxLength={3000} rows={4} /></label>
          <label>Foto ou PDF (opcional)<input type="file" name="anexo" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
          <button type="submit" className="botao">Enviar pedido</button>
        </form>
      </section>
      )}

      <section className="perfis-bloco" aria-label="Meus pedidos">
        <header className="perfis-faixa"><span>Meus pedidos</span></header>
        {pedidos.length === 0 && <p className="perfis-vazio">Você ainda não registrou pedidos.</p>}
        <ul className="perfis-lista">
          {pedidos.map((p) => (
            <li className="perfis-linha" key={p.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{p.titulo}</span>
                <span className="perfis-papel">{ROTULOS_TIPO[p.tipo]} · {ROTULOS_CATEGORIA[p.categoria]}</span>
                <span className="perfis-data">Protocolo {p.protocolo} · {p.criadoEm.split('-').reverse().join('/')} · {ROTULO_ESTADO[p.estado]}</span>
                {p.resposta && <span className="perfis-papel">Resposta: {p.resposta}</span>}
                {p.anexoNome && (ehPdf(p.anexoNome)
                  ? <BotaoVisualizarDocumento className="dv-link" doc={{ url: `/portal/servicos/anexo/${p.id}?modo=visualizar`, urlDownload: `/portal/servicos/anexo/${p.id}`, nome: p.anexoNome, categoria: 'Anexo do pedido', permitirImpressao: true }}>Ver anexo</BotaoVisualizarDocumento>
                  : <a href={`/portal/servicos/anexo/${p.id}`}>Ver anexo</a>)}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
