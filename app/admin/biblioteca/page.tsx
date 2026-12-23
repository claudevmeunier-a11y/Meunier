import { PASTAS_BIBLIOTECA, listarDocumentosBiblioteca, listarVersoesAdministracao } from '@/src/biblioteca/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { CampoDocumento } from '@/src/site/campo-documento';
import { enviarAcao, excluirDocumentoAcao, publicarAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';
import { ICONES_DOC } from '@/src/site/icones_documento';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Biblioteca · Administração' };

const ROTULO_CATEGORIA: Record<string, string> = {
  documentos_institucionais: 'Documentos institucionais',
  regulamentos_areas_comuns: 'Regulamentos de áreas comuns',
  leis: 'Leis',
  decretos: 'Decretos',
  projetos_associacao: 'Projetos da associação',
  informacoes_uteis: 'Informações úteis',
  comunicacao_interna: 'Comunicação interna',
  guias: 'Guias',
  comunicados: 'Comunicados',
  estatuto_regulamentos: 'Estatuto e Regulamentos',
  assembleias: 'Assembleias',
  transparencia: 'Transparência',
  formularios: 'Formulários',
  obras_engenharia: 'Obras e Engenharia',
  meio_ambiente: 'Meio Ambiente',
  manuais_orientacoes: 'Manuais e Orientações',
  memoria: 'Memória Golden Park',
  atas: 'Atas',
  regulamento_interno: 'Regulamento interno',
  decretos_leis: 'Decretos e leis',
  notas_fiscais: 'Notas fiscais',
  contratos: 'Contratos',
};
const ROTULO_ESTADO: Record<string, string> = { rascunho: 'Aguardando publicação', publicada: 'Publicada', arquivada: 'Arquivada' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('biblioteca.enviar') && !permissoes.has('biblioteca.publicar')) return <p role="alert">Sua conta não tem permissão para a biblioteca de documentos.</p>;
  const { ok, erro } = await searchParams;
  const versoes = await listarVersoesAdministracao(pool, ctx);
  const documentos = await listarDocumentosBiblioteca(pool, ctx);
  const podeEnviar = permissoes.has('biblioteca.enviar');
  const podePublicar = permissoes.has('biblioteca.publicar');

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Biblioteca</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /><path d="M6 17h13" /></svg>
      </div>

      {permissoes.has('biblioteca.configurar_leitura') && (
        <p><a className="botao-discreto" href="/admin/biblioteca/leitura">Configurar leitura por perfil</a></p>
      )}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="publicados">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /></svg>
          <span id="publicados">Documentos publicados</span>
        </header>
        {versoes.filter((v) => v.estado === 'publicada').length === 0 && <p className="perfis-vazio">Nenhum documento publicado ainda.</p>}
        <ul className="perfis-lista">
          {versoes.filter((v) => v.estado === 'publicada').map((v) => (
            <li key={v.versao_id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{v.titulo}</span>
                <span className="perfis-papel">{ROTULO_CATEGORIA[v.categoria]} · versão {v.numero}</span>
                <span className="perfis-data">
                  Publicado em {v.publicado_em ? new Date(v.publicado_em).toLocaleDateString('pt-BR') : '—'} · enviado por {v.enviado_por_email}
                </span>
              </div>
              <div className="doc-acoes">
                <BotaoVisualizarDocumento doc={{
                  url: `/admin/biblioteca/versoes/${v.versao_id}?modo=visualizar`, urlDownload: `/admin/biblioteca/versoes/${v.versao_id}`,
                  nome: v.titulo, categoria: ROTULO_CATEGORIA[v.categoria], versao: String(v.numero), situacao: ROTULO_ESTADO[v.estado], vigente: true, permitirImpressao: true,
                }} />
                <a className="doc-acao" href={`/admin/biblioteca/versoes/${v.versao_id}`}>{ICONES_DOC.baixar}Baixar</a>
                <a className="doc-acao" href="#versoes">{ICONES_DOC.historico}Histórico de versões</a>
                {podeEnviar && (
                  <form action={excluirDocumentoAcao} className="perfis-em-linha">
                    <input type="hidden" name="documento" value={v.documento_id} />
                    <BotaoConfirmar className="doc-acao doc-acao-perigo" mensagem={`Excluir "${v.titulo}"? O documento sai da área do morador; o arquivo e o histórico continuam guardados.`}>{ICONES_DOC.excluir}Excluir documento</BotaoConfirmar>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {podeEnviar && (
        <details className="perfis-bloco gp-janela">
          <summary className="perfis-faixa gp-janela-titulo">
            <span>+ Inserir documento (PDF)</span>
          </summary>
          <form action={enviarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <p>Para uma nova versão, escolha o documento existente. Para um documento novo, escolha a categoria e dê um nome a ele.</p>
            <p><label>Documento existente<br />
              <select name="documento" defaultValue="">
                <option value="">— Novo documento —</option>
                {documentos.map((d) => (
                  <option key={d.id} value={d.id}>{d.titulo} ({ROTULO_CATEGORIA[d.categoria]})</option>
                ))}
              </select>
            </label></p>
            <p><label>Categoria (para documento novo)<br />
              <select name="categoria" defaultValue="obras_engenharia">
                {PASTAS_BIBLIOTECA.map((c) => (
                  <option key={c} value={c}>{ROTULO_CATEGORIA[c]}</option>
                ))}
              </select>
            </label></p>
            <p><label>Nome do documento (para documento novo)<br />
              <input name="titulo" maxLength={200} placeholder="Ex.: Regulamento interno 2026" className="gp-campo-nome" />
            </label></p>
            <CampoDocumento nome="arquivo" titulo="Arquivo PDF" ajuda="PDF, JPEG, PNG ou WebP, até 20 MB" obrigatorio accept="application/pdf,image/jpeg,image/png,image/webp" />
            <button className="botao-verde" type="submit">Enviar</button>
          </form>
        </details>
      )}

      <section className="perfis-bloco" aria-labelledby="versoes">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /></svg>
          <span id="versoes">Aguardando publicação e arquivados</span>
        </header>
        {versoes.filter((v) => v.estado !== 'publicada').length === 0 && <p className="perfis-vazio">Nenhum documento aguardando publicação.</p>}
        <ul className="perfis-lista">
          {versoes.filter((v) => v.estado !== 'publicada').map((v) => (
            <li key={v.versao_id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{v.titulo}</span>
                <span className="perfis-papel">{ROTULO_CATEGORIA[v.categoria]} · versão {v.numero} · {ROTULO_ESTADO[v.estado]}</span>
                <span className="perfis-data">
                  Enviado por {v.enviado_por_email} em {new Date(v.enviado_em).toLocaleDateString('pt-BR')}
                </span>
              </div>
              <div className="doc-acoes">
                <BotaoVisualizarDocumento compacto rotulo="Visualizar" doc={{
                  url: `/admin/biblioteca/versoes/${v.versao_id}?modo=visualizar`, urlDownload: `/admin/biblioteca/versoes/${v.versao_id}`,
                  nome: v.titulo, categoria: ROTULO_CATEGORIA[v.categoria], versao: String(v.numero), situacao: ROTULO_ESTADO[v.estado], vigente: false, permitirImpressao: true,
                }} />
                <a className="doc-acao" href={`/admin/biblioteca/versoes/${v.versao_id}`}>{ICONES_DOC.baixar}Baixar</a>
                {podePublicar && v.estado === 'rascunho' && (
                  <form action={publicarAcao} className="perfis-em-linha">
                    {' '}<input type="hidden" name="versao" value={v.versao_id} />
                    <button className="botao" type="submit">Publicar esta versão</button>
                  </form>
                )}
                {podeEnviar && v.estado !== 'arquivada' && (
                  <form action={excluirDocumentoAcao} className="perfis-em-linha">
                    <input type="hidden" name="documento" value={v.documento_id} />
                    <BotaoConfirmar className="doc-acao doc-acao-perigo" mensagem={`Excluir "${v.titulo}"? O arquivo e o histórico continuam guardados.`}>{ICONES_DOC.excluir}Excluir documento</BotaoConfirmar>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
