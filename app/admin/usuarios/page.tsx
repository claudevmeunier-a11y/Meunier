import { listarPapeis, listarPessoas } from '@/src/identidade/gestao_usuarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { papeisAcao } from './acoes';
import { FormularioCadastro } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Perfis e permissões · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('usuarios.ver')) return <p role="alert">Sua conta não tem permissão para ver as pessoas da organização.</p>;
  const podeGerenciar = permissoes.has('usuarios.gerenciar');
  const { ok, erro } = await searchParams;
  const pessoas = await listarPessoas(pool, ctx);
  const papeis = await listarPapeis(pool, ctx);

  return (
    <>
      <h1>Perfis e permissões</h1>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section aria-labelledby="lista">
        <h2 id="lista">Perfis cadastrados ({pessoas.length})</h2>
        {pessoas.length === 0 && <p>Nenhuma pessoa cadastrada.</p>}
        <ul className="lista-perfis">
          {pessoas.map((p) => (
            <li key={p.participacao_id}>
              {podeGerenciar ? (
                <details>
                  <summary>
                    <span className="lista-perfis-nome">{p.nome}</span>
                    <span className="lista-perfis-ver">Ver perfil</span>
                  </summary>
                  <form action={papeisAcao} className="lista-perfis-form">
                    <input type="hidden" name="participacao" value={p.participacao_id} />
                    <p className="lista-perfis-email">{p.email} {p.ativo ? '' : '(inativa)'}</p>
                    <fieldset>
                      <legend>Perfil</legend>
                      {papeis.map((r) => (
                        <label key={r.codigo}>
                          <input type="checkbox" name="papeis" value={r.codigo} defaultChecked={p.papeis.includes(r.codigo)} /> {r.nome}
                        </label>
                      ))}
                    </fieldset>
                    <button className="botao" type="submit">Salvar perfil</button>
                  </form>
                </details>
              ) : (
                <p className="lista-perfis-nome">{p.nome} · Perfil: {p.papeis.map((c: string) => papeis.find((r) => r.codigo === c)?.nome ?? c).join(', ') || 'nenhum'}</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {podeGerenciar && (
        <section aria-labelledby="novo">
          <h2 id="novo">Adicionar perfil</h2>
          <FormularioCadastro papeis={papeis} />
        </section>
      )}
    </>
  );
}
