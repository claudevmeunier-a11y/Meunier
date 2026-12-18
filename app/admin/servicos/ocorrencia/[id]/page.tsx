import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { detalheOcorrencia, ROTULOS_CATEGORIA, ROTULOS_TIPO } from '@/src/ocorrencias/servico';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';
import { responderOcorrenciaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ocorrência · Administração · Golden Park Ecolazer Residence' };

const ESTADO = { recebido: 'Nova', em_analise: 'Em análise', respondido: 'Respondida' } as const;

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  let o;
  try {
    o = await detalheOcorrencia(obterPool(), ctx, id);
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para responder ocorrências.</p>;
    throw e;
  }
  if (!o) notFound();

  return (
    <>
      <p className="processo-voltar"><Link href="/admin/painel#ocorrencias">‹ Voltar às ocorrências</Link></p>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">{ROTULOS_TIPO[o.tipo]}</h1>
          <p className="painel-data">Protocolo {o.protocolo} · {ROTULOS_CATEGORIA[o.categoria]}</p>
        </div>
        <span className={`status ${o.estado === 'respondido' ? 'status-ok' : o.estado === 'em_analise' ? 'status-andamento' : 'status-inicio'}`}>{ESTADO[o.estado]}</span>
      </div>
      {ok && <p className="perfis-aviso" role="status">{ok}</p>}
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}

      <section className="perfis-bloco">
        <header className="perfis-faixa"><span>{o.titulo}</span></header>
        <div className="perfis-conteudo">
          <p className="perfis-data">Registrada em {o.criadoEm.split('-').reverse().join('/')}{o.autor ? ` por ${o.autor}` : ''}</p>
          <p className="perfis-texto-linhas">{o.descricao}</p>
          {o.anexoNome && (ehPdf(o.anexoNome)
            ? <BotaoVisualizarDocumento className="dv-link" doc={{ url: `/portal/servicos/anexo/${o.id}?modo=visualizar`, urlDownload: `/portal/servicos/anexo/${o.id}`, nome: o.anexoNome, categoria: 'Anexo da ocorrência', permitirImpressao: true }}>Ver anexo</BotaoVisualizarDocumento>
            : <p><a href={`/portal/servicos/anexo/${o.id}`}>Ver anexo</a></p>)}
          {o.resposta && <p><strong>Resposta:</strong> {o.resposta}</p>}
          <form action={responderOcorrenciaAcao}>
            <input type="hidden" name="id" value={o.id} />
            <label>{o.resposta ? 'Nova resposta' : 'Resposta'}<textarea name="resposta" required maxLength={3000} rows={4} /></label>
            <p><button type="submit" className="botao">Registrar resposta</button></p>
          </form>
        </div>
      </section>
    </>
  );
}
