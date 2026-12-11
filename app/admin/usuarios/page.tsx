import { listarPapeis, listarPessoas } from '@/src/identidade/gestao_usuarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { papeisAcao } from './acoes';
import { FormularioCadastro } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pessoas e permissões · Administração' };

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
      <h1>Pessoas e permissões</h1>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section aria-labelledby="lista">
        <h2 id="lista">Pessoas cadastradas ({pessoas.length})</h2>
        {pessoas.length === 0 && <p>Nenhuma pessoa cadastrada.</p>}
        {pessoas.map((p) => (
          <article className="cartao" key={p.participacao_id}>
            <p><strong>{p.nome}</strong> · {p.email} {p.ativo ? '' : '(inativa)'}</p>
            {podeGerenciar ? (
              <form action={papeisAcao}>
                <input type="hidden" name="participacao" value={p.participacao_id} />
                <fieldset>
                  <legend>Papéis</legend>
                  {papeis.map((r) => (
                    <label key={r.codigo} style={{ display: 'block' }}>
                      <input type="checkbox" name="papeis" value={r.codigo} defaultChecked={p.papeis.includes(r.codigo)} /> {r.nome}
                    </label>
                  ))}
                </fieldset>
                <button className="botao" type="submit">Salvar papéis</button>
              </form>
            ) : (
              <p>Papéis: {p.papeis.map((c: string) => papeis.find((r) => r.codigo === c)?.nome ?? c).join(', ') || 'nenhum'}</p>
            )}
          </article>
        ))}
      </section>

      {podeGerenciar && (
        <section aria-labelledby="novo">
          <h2 id="novo">Adicionar pessoa</h2>
          <FormularioCadastro papeis={papeis} />
        </section>
      )}
    </>
  );
}
