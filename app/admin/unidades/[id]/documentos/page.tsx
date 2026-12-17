import { listarDocumentosUnidade, SETORES_UNIDADE } from '@/src/cadastro/documentos_unidade';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { CampoDocumento } from '@/src/site/campo-documento';
import { anexarAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ehPdf } from '@/src/site/tipo_documento';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Documentos da unidade · Administração' };

const ROTULO_SETOR: Record<string, string> = { administrativo: 'Setor administrativo', obras: 'Setor de obras', juridico: 'Setor jurídico' };
const UUID = /^[0-9a-f-]{36}$/i;

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  if (!UUID.test(id)) return <p role="alert">Unidade não encontrada.</p>;
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const setoresPermitidos = SETORES_UNIDADE.filter((s) => permissoes.has(`documentos_unidade.${s}`));
  if (setoresPermitidos.length === 0) return <p role="alert">Sua conta não tem permissão para os documentos de nenhum setor.</p>;
  const { ok, erro } = await searchParams;
  const documentos = await listarDocumentosUnidade(pool, ctx, id);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Documentos da unidade</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
      </div>

      <p><a href={`/admin/unidades/${id}`}>Voltar à ficha da unidade</a></p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {setoresPermitidos.map((setor) => (
        <section key={setor} className="perfis-bloco" aria-labelledby={`setor-${setor}`}>
          <header className="perfis-faixa">
            <svg {...ICONE}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
            <span id={`setor-${setor}`}>{ROTULO_SETOR[setor]}</span>
          </header>
          {documentos.filter((d) => d.setor === setor).length === 0 && <p className="perfis-vazio">Nenhum documento anexado.</p>}
          <ul className="perfis-lista">
            {documentos.filter((d) => d.setor === setor).map((d) => (
              <li key={d.id} className="perfis-linha">
                <div className="perfis-dados">
                  {ehPdf(d.nome_arquivo)
                    ? <BotaoVisualizarDocumento className="dv-link perfis-nome" doc={{ url: `/admin/unidades/documentos/${d.id}?modo=visualizar`, urlDownload: `/admin/unidades/documentos/${d.id}`, nome: d.nome_arquivo, categoria: 'Ficha da unidade', permitirImpressao: true }}>{d.nome_arquivo}</BotaoVisualizarDocumento>
                    : <a href={`/admin/unidades/documentos/${d.id}`} className="perfis-nome">{d.nome_arquivo}</a>}
                  <span className="perfis-data">Enviado em {new Date(d.enviado_em).toLocaleDateString('pt-BR')}</span>
                </div>
              </li>
            ))}
          </ul>
          <form action={anexarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <input type="hidden" name="unidade" value={id} />
            <input type="hidden" name="setor" value={setor} />
            <CampoDocumento nome="arquivo" titulo="Anexar arquivo" ajuda="PDF, JPEG, PNG ou WebP, até 20 MB" obrigatorio accept="application/pdf,image/jpeg,image/png,image/webp" />
            <button className="botao" type="submit">Anexar</button>
          </form>
        </section>
      ))}
    </div>
  );
}
