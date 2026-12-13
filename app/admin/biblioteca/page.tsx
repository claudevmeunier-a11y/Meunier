import { CATEGORIAS_BIBLIOTECA, listarDocumentosBiblioteca, listarVersoesAdministracao } from '@/src/biblioteca/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { bloqueiaAutoPublicacao } from '@/src/seguranca/politica';
import { enviarAcao, excluirDocumentoAcao, publicarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Biblioteca de documentos · Administração' };

const ROTULO_CATEGORIA: Record<string, string> = {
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
        <h1>Biblioteca de documentos</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /><path d="M6 17h13" /></svg>
      </div>

      {permissoes.has('biblioteca.configurar_leitura') && (
        <p><a className="botao-discreto" href="/admin/biblioteca/leitura">Configurar leitura por perfil</a></p>
      )}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {podeEnviar && (
        <section className="perfis-bloco" aria-labelledby="anexar">
          <header className="perfis-faixa">
            <span id="anexar">Anexar documento ou nova versão</span>
          </header>
          <form action={enviarAcao} encType="multipart/form-data" className="perfis-conteudo">
            <p>Para uma nova versão, escolha o documento existente. Para um documento novo, escolha a categoria e informe o título.</p>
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
                {CATEGORIAS_BIBLIOTECA.map((c) => (
                  <option key={c} value={c}>{ROTULO_CATEGORIA[c]}</option>
                ))}
              </select>
            </label></p>
            <p><label>Título (para documento novo)<br />
              <input name="titulo" maxLength={200} />
            </label></p>
            <p><label>Arquivo (PDF, JPEG, PNG ou WebP, até 20 MB)<br />
              <input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
            </label></p>
            <button className="botao-verde" type="submit">Enviar</button>
          </form>
        </section>
      )}

      <section className="perfis-bloco" aria-labelledby="versoes">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /></svg>
          <span id="versoes">Documentos e versões</span>
        </header>
        {versoes.length === 0 && <p className="perfis-vazio">Nenhum documento enviado ainda.</p>}
        <ul className="perfis-lista">
          {versoes.map((v) => (
            <li key={v.versao_id} className="perfis-linha" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div className="perfis-dados">
                <span className="perfis-nome">{v.titulo}</span>
                <span className="perfis-papel">{ROTULO_CATEGORIA[v.categoria]} · versão {v.numero} · {ROTULO_ESTADO[v.estado]}</span>
                <span className="perfis-data">
                  Enviado por {v.enviado_por_email} em {new Date(v.enviado_em).toLocaleDateString('pt-BR')}
                  {v.publicado_em && ` · publicado em ${new Date(v.publicado_em).toLocaleDateString('pt-BR')}`}
                </span>
              </div>
              <p>
                <a href={`/admin/biblioteca/versoes/${v.versao_id}`}>Baixar {v.nome_arquivo}</a>
                {podePublicar && v.estado === 'rascunho' && !bloqueiaAutoPublicacao(v.enviado_por, ctx.usuarioId) && (
                  <form action={publicarAcao} style={{ display: 'inline' }}>
                    {' '}<input type="hidden" name="versao" value={v.versao_id} />
                    <button className="botao" type="submit">Publicar esta versão</button>
                  </form>
                )}
                {v.estado === 'rascunho' && bloqueiaAutoPublicacao(v.enviado_por, ctx.usuarioId) && (
                  <span> · Aguardando aprovação de outro administrador</span>
                )}
                {podeEnviar && v.estado !== 'arquivada' && (
                  <form action={excluirDocumentoAcao} style={{ display: 'inline' }}>
                    {' '}<input type="hidden" name="documento" value={v.documento_id} />
                    <button className="botao-perigo" type="submit">Excluir documento</button>
                  </form>
                )}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
