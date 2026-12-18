import { listarDependentesSemDados } from '@/src/cadastro/dependentes_sem_dados';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { informarDependenteAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dependentes sem data de nascimento · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para gerenciar cadastros.</p>;
  const { ok, erro } = await searchParams;
  const pendentes = await listarDependentesSemDados(pool, ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Dependentes sem data de nascimento</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      {pendentes.length === 0 ? (
        <p>Todos os dependentes têm data de nascimento e sexo informados.</p>
      ) : (
        pendentes.map((d) => (
          <section key={d.id} className="perfis-bloco" aria-label={`Dependente ${d.nome}`}>
            <form action={informarDependenteAcao} className="perfis-conteudo">
              <input type="hidden" name="id" value={d.id} />
              <p><strong>{d.nome || 'Sem nome'}</strong> · unidade {d.unidade}</p>
              <p><label>Data de nascimento<br /><input type="date" name="nascimento" required /></label></p>
              <p>
                <label>Sexo<br />
                  <select name="sexo" required defaultValue="">
                    <option value="" disabled>Escolha</option>
                    <option value="masculino">masculino</option>
                    <option value="feminino">feminino</option>
                    <option value="outro">outro</option>
                    <option value="nao_informado">prefiro não informar</option>
                  </select>
                </label>
              </p>
              <button className="botao" type="submit">Salvar</button>
            </form>
          </section>
        ))
      )}
    </div>
  );
}
