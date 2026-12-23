import { notFound } from 'next/navigation';
import { listarBiblioteca, pastasLegiveis, PASTAS_BIBLIOTECA, type CategoriaBiblioteca } from '@/src/biblioteca/servico';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { APRESENTACAO_CATEGORIA } from '@/src/biblioteca/apresentacao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ICONES_DOC } from '@/src/site/icones_documento';

export const dynamic = 'force-dynamic';

export default async function Pagina({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  if (!(PASTAS_BIBLIOTECA as readonly string[]).includes(categoria)) notFound();
  const tipo = categoria as CategoriaBiblioteca;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('portal.acessar') || !permissoes.has('biblioteca.ver')) notFound();

  let documentos: Awaited<ReturnType<typeof listarBiblioteca>> = [];
  try {
    documentos = (await listarBiblioteca(pool, sessao.ctx, tipo));
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao)) throw erro;
  }
  // Pasta não liberada para o perfil (ex.: Comunicação interna para morador) não abre.
  if (!(await pastasLegiveis(pool, sessao.ctx).catch(() => [] as CategoriaBiblioteca[])).includes(tipo)) notFound();
  const areas = tipo === 'regulamentos_areas_comuns' ? await infoRegulamento(pool, sessao.ctx.organizacaoId, 'areas_comuns') : null;
  const apresentacao = APRESENTACAO_CATEGORIA[tipo];

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>{apresentacao.rotulo}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <p><a className="botao-discreto" href="/portal/documentos">Voltar aos documentos</a></p>
      {areas && (
        <section className="perfis-bloco portal-bloco" aria-label="Regulamento das áreas comuns">
          <ul className="perfis-lista">
            <li className="perfis-linha">
              <div className="perfis-dados"><span className="perfis-nome">Regulamento das áreas comuns</span><span className="perfis-data">Atualizado em {areas.atualizadoEm}</span></div>
              <div className="doc-acoes"><BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{ url: '/portal/regulamento/areas_comuns?modo=visualizar', urlDownload: '/portal/regulamento/areas_comuns', nome: 'Regulamento das áreas comuns', categoria: 'Regulamentos de áreas comuns' }} /></div>
            </li>
          </ul>
        </section>
      )}
      {documentos.length === 0 && areas ? null : documentos.length === 0 ? (
        <p role="status" className="perfis-aviso">Ainda não há documentos publicados neste tipo.</p>
      ) : (
        <section className="perfis-bloco portal-bloco" aria-label={apresentacao.rotulo}>
          <ul className="perfis-lista">
            {documentos.map((d) => (
              <li className="perfis-linha" key={d.documento_id}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{d.titulo}</span>
                  <span className="perfis-data">{new Date(d.publicado_em).toLocaleDateString('pt-BR')}</span>
                </div>
                <div className="doc-acoes">
                  <BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{
                    url: `/portal/documentos/arquivo/${d.versao_id}?modo=visualizar`, urlDownload: `/portal/documentos/arquivo/${d.versao_id}`,
                    nome: d.titulo, categoria: apresentacao.rotulo, versao: String(d.numero), situacao: 'Publicada', vigente: true, permitirImpressao: true,
                  }} />
                  <a className="doc-acao" href={`/portal/documentos/arquivo/${d.versao_id}`}>{ICONES_DOC.baixar}Baixar</a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
