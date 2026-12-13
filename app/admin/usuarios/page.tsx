import { listarPapeis, listarPessoas } from '@/src/identidade/gestao_usuarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { desativarAcao, excluirAcao, papeisAcao, reativarAcao } from './acoes';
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

      <section aria-label="Perfis cadastrados">
        {pessoas.length === 0 && <p>Nenhuma pessoa cadastrada.</p>}
        <ul className="lista-perfis">
          {pessoas.map((p) => (
            <li key={p.participacao_id}>
              {podeGerenciar ? (
                <div className="lista-perfis-linha">
                  <div className="lista-perfis-dados">
                    <span className="lista-perfis-nome">{p.nome}</span>
                    <span className="lista-perfis-perfil">{p.papeis.map((c: string) => papeis.find((r) => r.codigo === c)?.nome ?? c).join(', ') || 'Sem perfil'}{p.ativo ? '' : ' (inativa)'}</span>
                    <span className="lista-perfis-data">Incluído em {new Date(p.criado_em).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <div className="lista-perfis-acoes">
                    <details className="lista-perfis-ver">
                      <summary aria-label={`Ver perfil de ${p.nome}`} title="Ver perfil">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                      </summary>
                      <form action={papeisAcao} className="lista-perfis-form">
                        <input type="hidden" name="participacao" value={p.participacao_id} />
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
                    <button type="button" className="lista-perfis-lapis" disabled aria-label={`Editar ${p.nome} (em breve)`} title="Editar (em breve)">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    </button>
                    <form action={p.ativo ? desativarAcao : reativarAcao} className="lista-perfis-ativar">
                      <input type="hidden" name="participacao" value={p.participacao_id} />
                      <button type="submit" className="lista-perfis-lapis" aria-label={p.ativo ? `Desativar ${p.nome}` : `Reativar ${p.nome}`} title={p.ativo ? 'Desativar (pode reativar depois)' : 'Reativar'}>
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p.ativo ? <><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></> : <><path d="M5 12l5 5L20 7" /></>}</svg>
                      </button>
                    </form>
                    <details className="lista-perfis-excluir">
                      <summary aria-label={`Excluir acesso de ${p.nome}`} title="Excluir acesso">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#b3261e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg>
                      </summary>
                      <form action={excluirAcao} className="lista-perfis-form">
                        <input type="hidden" name="participacao" value={p.participacao_id} />
                        <p>Excluir o acesso de <strong>{p.nome}</strong>? A pessoa deixa de entrar com este acesso. O histórico é mantido.</p>
                        <button className="botao botao-perigo" type="submit">Confirmar exclusão</button>
                      </form>
                    </details>
                  </div>
                </div>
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
