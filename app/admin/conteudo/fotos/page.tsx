import { listarImagens } from '@/src/conteudo/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { enviarFotoAcao, publicarFotoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fotos do site · Administração' };

const ESTADOS: Record<string, string> = { rascunho: 'Aguardando publicação', publicada: 'Publicada', arquivada: 'Arquivada' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('conteudo.ver')) return <p role="alert">Sua conta não tem permissão para ver as fotos do site.</p>;
  const { ok, erro } = await searchParams;
  const fotos = await listarImagens(pool, ctx);

  return (
    <>
      <h1>Fotos do site</h1>
      <p>JPEG, PNG ou WebP, até 3 MB. Depois de enviar, outra pessoa publica. Use o ID na galeria de Conteúdo do site.</p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      {permissoes.has('conteudo.editar') && (
        <section className="cartao" aria-labelledby="enviar">
          <h2 id="enviar">Enviar foto</h2>
          <form action={enviarFotoAcao}>
            <p><label>Arquivo<br /><input type="file" name="arquivo" accept="image/jpeg,image/png,image/webp" required /></label></p>
            <p><label>Legenda (opcional)<br /><input name="legenda" maxLength={300} /></label></p>
            <button className="botao" type="submit">Enviar</button>
          </form>
        </section>
      )}

      <section aria-labelledby="lista">
        <h2 id="lista">Fotos enviadas</h2>
        {fotos.length === 0 && <p>Nenhuma foto enviada.</p>}
        {fotos.map((f) => (
          <article className="cartao" key={f.id}>
            <p><strong>{f.nome}</strong> · {ESTADOS[f.estado] ?? f.estado} · {Math.round(f.tamanho / 1024)} KB</p>
            <p><small>ID: <code>{f.id}</code></small></p>
            {f.estado === 'rascunho' && permissoes.has('conteudo.publicar') && f.autor_id !== ctx.usuarioId && (
              <form action={publicarFotoAcao}>
                <input type="hidden" name="id" value={f.id} />
                <button className="botao" type="submit">Publicar</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
