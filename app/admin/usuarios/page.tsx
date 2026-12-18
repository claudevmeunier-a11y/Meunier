import Link from 'next/link';
import { listarPapeis, listarPessoas, usuariosGestores } from '@/src/identidade/gestao_usuarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { excluirAcao, papeisAcao } from './acoes';
import { FormularioCadastro } from './formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Perfis e permissões · Administração' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const [permissoes, gestores] = await comOrganizacao(pool, ctx.organizacaoId, async (c) => [await permissoesEfetivas(c, ctx), await usuariosGestores(c, ctx.organizacaoId)] as const);
  if (!permissoes.has('usuarios.ver')) return <p role="alert">Sua conta não tem permissão para ver as pessoas da organização.</p>;
  const podeGerenciar = permissoes.has('usuarios.gerenciar');
  // Administrativo edita nome, e-mail e senha temporária; conta de Gestor do sistema só outro Gestor edita.
  const ehGestor = permissoes.has('sistema.configurar');
  const podeEditar = (usuarioId: string) => podeGerenciar && (ehGestor || !gestores.has(usuarioId));
  const { ok, erro } = await searchParams;
  const pessoas = await listarPessoas(pool, ctx);
  const papeis = await listarPapeis(pool, ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Perfis e permissões</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 4 13c0-4 3-8 9-9 0 6-2 11-2 16Z" /><path d="M4 20c3-4 6-7 10-9" /></svg>
      </div>

      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Perfis cadastrados">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.1-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.5c2.6 0 4.6 1.6 5.2 4.5" /></svg>
          <span>{ok ?? ''}</span>
        </header>
        {pessoas.length === 0 && <p className="perfis-vazio">Nenhuma pessoa cadastrada.</p>}
        <ul className="perfis-lista">
          {pessoas.map((p) => (
            <li key={p.participacao_id} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{p.nome}</span>
                <span className="perfis-papel">{p.papeis.map((c: string) => papeis.find((r) => r.codigo === c)?.nome ?? c).join(', ') || 'Sem perfil'}{p.ativo ? '' : ' (Inativa)'}</span>
                <span className="perfis-data">Incluído em {new Date(p.criado_em).toLocaleDateString('pt-BR')}</span>
              </div>
              {podeGerenciar ? (
                <div className="perfis-acoes">
                  <details className="perfis-ver">
                    <summary aria-label={`Ver perfil de ${p.nome}`} title="Ver perfil">
                      <svg {...ICONE} width={20} height={20}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                    </summary>
                    <dl className="perfis-ficha" aria-label={`Ficha de ${p.nome}`}>
                      <dt>Nome</dt><dd>{p.nome}</dd>
                      <dt>E-mail</dt><dd><a href={`mailto:${p.email}`}>{p.email}</a></dd>
                      <dt>Perfis</dt><dd>{p.papeis.map((c: string) => papeis.find((r) => r.codigo === c)?.nome ?? c).join(', ') || 'Sem perfil'}</dd>
                      <dt>Situação</dt><dd>{p.ativo ? 'Ativa' : 'Inativa'}</dd>
                      <dt>Incluído em</dt><dd>{new Date(p.criado_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</dd>
                      {(p.unidades as { id: string; identificador: string; tipo: string }[]).length > 0 && (
                        <><dt>Unidades</dt><dd>{(p.unidades as { id: string; identificador: string; tipo: string }[]).map((u, i) => (
                          <span key={u.id}>{i > 0 && ', '}<Link href={`/admin/unidades/${u.id}`}>{u.identificador}</Link> ({u.tipo})</span>
                        ))}</dd></>
                      )}
                      {p.papeis.includes('food_truck') && (
                        <><dt>Food Truck</dt><dd><Link href={`/admin/food-truck/fornecedores/${p.usuario_id}`}>Ver ficha do fornecedor</Link></dd></>
                      )}
                    </dl>
                    <form action={papeisAcao} className="perfis-form">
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
                  <span className="perfis-divisor" aria-hidden="true" />
                  {podeEditar(p.usuario_id) && (
                    <Link className="perfis-lapis" href={`/admin/usuarios/${p.participacao_id}`} aria-label={`Editar ${p.nome}`} title="Editar">
                      <svg {...ICONE} width={18} height={18}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    </Link>
                  )}
                  <details className="perfis-excluir">
                    <summary aria-label={`Excluir acesso de ${p.nome}`} title="Excluir acesso">
                      <svg {...ICONE} width={18} height={18} className="perfis-icone-erro"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg>
                    </summary>
                    <form action={excluirAcao} className="perfis-form">
                      <input type="hidden" name="participacao" value={p.participacao_id} />
                      <p>Excluir o acesso de <strong>{p.nome}</strong>? A pessoa deixa de entrar com este acesso. O histórico é mantido.</p>
                      <button className="botao botao-perigo" type="submit">Confirmar exclusão</button>
                    </form>
                  </details>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {podeGerenciar && (
        <section className="perfis-bloco" aria-labelledby="novo">
          <header className="perfis-faixa">
            <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v8M8 12h8" /></svg>
            <h2 id="novo">Adicionar perfil</h2>
          </header>
          <div className="perfis-corpo">
            <FormularioCadastro papeis={papeis} />
          </div>
        </section>
      )}
    </div>
  );
}
