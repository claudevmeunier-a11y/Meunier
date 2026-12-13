import { listarTodos } from '@/src/comunicacao/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { criarAcao, publicarAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicados · Administração' };

const ESTADOS = { rascunho: 'Rascunho', publicado: 'Publicado', arquivado: 'Arquivado' } as const;

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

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
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Comunicados</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
      </div>

      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}

      <section className="perfis-bloco" aria-labelledby="novo">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          <span id="novo">Novo comunicado</span>
        </header>
        <form action={criarAcao} className="perfis-conteudo">
          <p><label>Título<br /><input name="titulo" required maxLength={200} style={{ width: '100%' }} /></label></p>
          <p><label>Texto<br /><textarea name="corpo" required rows={5} maxLength={20000} style={{ width: '100%' }} /></label></p>
          <button className="botao" type="submit">Salvar rascunho</button>
        </form>
      </section>

      <section className="perfis-bloco" aria-labelledby="lista">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          <span id="lista">Todos os comunicados</span>
        </header>
        {lista.length === 0 && <p className="perfis-vazio">Nenhum comunicado ainda.</p>}
        <ul className="perfis-lista">
          {lista.map((c) => (
            <li key={c.id} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{c.titulo}</span>
                <span className="perfis-papel">{ESTADOS[c.estado]}</span>
                {c.publicadoEm && <span className="perfis-data">Publicado em {new Date(c.publicadoEm).toLocaleString('pt-BR')}</span>}
              </div>
              {c.estado === 'rascunho' && podePublicar && c.autorId !== ctx.usuarioId && (
                <form action={publicarAcao}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="botao" type="submit">Publicar</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
