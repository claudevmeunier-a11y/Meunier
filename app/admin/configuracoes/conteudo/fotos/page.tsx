import { listarImagens } from '@/src/conteudo/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { enviarFotoAcao, publicarFotoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fotos do site · Administração' };

const ESTADOS: Record<string, string> = { rascunho: 'Aguardando publicação', publicada: 'Publicada', arquivada: 'Arquivada' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('conteudo.ver')) return <p role="alert">Sua conta não tem permissão para ver as fotos do site.</p>;
  const { ok, erro } = await searchParams;
  const fotos = await listarImagens(pool, ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Fotos do site</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {permissoes.has('conteudo.editar') && (
        <details className="perfis-recolher perfis-bloco"><summary>Enviar foto</summary>
          <div className="perfis-conteudo">
            <p>JPEG, PNG ou WebP, até 3 MB. Depois de enviar, outra pessoa publica. As fotos publicadas aparecem automaticamente no carrossel da página inicial (até as oito mais recentes).</p>
            <form action={enviarFotoAcao}>
              <p><label>Arquivo<br /><input type="file" name="arquivo" accept="image/jpeg,image/png,image/webp" required /></label></p>
              <p><label>Legenda (opcional)<br /><input name="legenda" maxLength={300} /></label></p>
              <button className="botao" type="submit">Enviar</button>
            </form>
          </div>
        </details>
      )}

      <section className="perfis-bloco" aria-labelledby="lista">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>
          <span id="lista">Fotos enviadas</span>
        </header>
        {fotos.length === 0 && <p className="perfis-vazio">Nenhuma foto enviada.</p>}
        <ul className="perfis-lista">
          {fotos.map((f) => (
            <li key={f.id} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{f.nome}</span>
                <span className="perfis-papel">{ESTADOS[f.estado] ?? f.estado} · {Math.round(f.tamanho / 1024)} KB</span>
                <span className="perfis-data">ID: <code>{f.id}</code></span>
              </div>
              {f.estado === 'rascunho' && permissoes.has('conteudo.publicar') && f.autor_id !== ctx.usuarioId && (
                <form action={publicarFotoAcao}>
                  <input type="hidden" name="id" value={f.id} />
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
