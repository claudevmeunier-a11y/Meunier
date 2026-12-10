import { listarTodos } from '@/src/comunicacao/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { criarAcao, publicarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicados · Administração' };

const ESTADOS = { rascunho: 'Rascunho', publicado: 'Publicado', arquivado: 'Arquivado' } as const;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('comunicados.editar')) {
    return <p role="alert">Sua conta não tem permissão para gerenciar comunicados.</p>;
  }
  const podePublicar = permissoes.has('comunicados.publicar');
  const { ok, erro } = await searchParams;
  const lista = await listarTodos(pool, ctx);

  return (
    <>
      <h1>Comunicados</h1>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section className="cartao" aria-labelledby="novo">
        <h2 id="novo">Novo comunicado</h2>
        <form action={criarAcao}>
          <p><label>Título<br /><input name="titulo" required maxLength={200} style={{ width: '100%' }} /></label></p>
          <p><label>Texto<br /><textarea name="corpo" required rows={5} maxLength={20000} style={{ width: '100%' }} /></label></p>
          <button className="botao" type="submit">Salvar rascunho</button>
        </form>
      </section>

      <section aria-labelledby="lista">
        <h2 id="lista">Todos os comunicados</h2>
        {lista.length === 0 && <p>Nenhum comunicado ainda.</p>}
        {lista.map((c) => (
          <article className="cartao" key={c.id}>
            <h3>{c.titulo}</h3>
            <p><small>{ESTADOS[c.estado]}{c.publicadoEm ? ` · publicado em ${new Date(c.publicadoEm).toLocaleString('pt-BR')}` : ''}</small></p>
            {c.estado === 'rascunho' && podePublicar && c.autorId !== ctx.usuarioId && (
              <form action={publicarAcao}>
                <input type="hidden" name="id" value={c.id} />
                <button className="botao" type="submit">Publicar</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
