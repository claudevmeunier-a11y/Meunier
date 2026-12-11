import { CATEGORIAS_BIBLIOTECA, listarDocumentosBiblioteca, listarVersoesAdministracao } from '@/src/biblioteca/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { bloqueiaAutoPublicacao } from '@/src/seguranca/politica';
import { enviarAcao, publicarAcao } from './acoes';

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
};
const ROTULO_ESTADO: Record<string, string> = { rascunho: 'Aguardando publicação', publicada: 'Publicada', arquivada: 'Arquivada' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('biblioteca.ver')) return <p role="alert">Sua conta não tem permissão para a biblioteca de documentos.</p>;
  const { ok, erro } = await searchParams;
  const versoes = await listarVersoesAdministracao(pool, ctx);
  const documentos = await listarDocumentosBiblioteca(pool, ctx);
  const podeEnviar = permissoes.has('biblioteca.enviar');
  const podePublicar = permissoes.has('biblioteca.publicar');

  return (
    <>
      <h1>Biblioteca de documentos</h1>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      {podeEnviar && (
        <section aria-labelledby="enviar">
          <h2 id="enviar">Enviar documento ou nova versão</h2>
          <form action={enviarAcao} encType="multipart/form-data" className="cartao">
            <p>Para uma nova versão, escolha o documento existente. Para um documento novo, escolha a categoria e informe o título.</p>
            <label>Documento existente
              <select name="documento" defaultValue="">
                <option value="">— Novo documento —</option>
                {documentos.map((d) => (
                  <option key={d.id} value={d.id}>{d.titulo} ({ROTULO_CATEGORIA[d.categoria]})</option>
                ))}
              </select>
            </label>
            <label>Categoria (para documento novo)
              <select name="categoria" defaultValue="obras_engenharia">
                {CATEGORIAS_BIBLIOTECA.map((c) => (
                  <option key={c} value={c}>{ROTULO_CATEGORIA[c]}</option>
                ))}
              </select>
            </label>
            <label>Título (para documento novo)
              <input name="titulo" maxLength={200} />
            </label>
            <label>Arquivo (PDF, JPEG, PNG ou WebP, até 20 MB)
              <input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
            </label>
            <button className="botao" type="submit">Enviar</button>
          </form>
        </section>
      )}

      <section aria-labelledby="versoes">
        <h2 id="versoes">Documentos e versões</h2>
        {versoes.length === 0 && <p>Nenhum documento enviado ainda.</p>}
        {versoes.map((v) => (
          <article className="cartao" key={v.versao_id}>
            <p>
              <strong>{v.titulo}</strong> · {ROTULO_CATEGORIA[v.categoria]} · versão {v.numero} · {ROTULO_ESTADO[v.estado]}
            </p>
            <p>
              Enviado por {v.enviado_por_email} em {new Date(v.enviado_em).toLocaleDateString('pt-BR')}
              {v.publicado_em && ` · publicado em ${new Date(v.publicado_em).toLocaleDateString('pt-BR')}`}
            </p>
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
            </p>
          </article>
        ))}
      </section>
    </>
  );
}
