import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarVeiculos } from '@/src/servicos/veiculos';
import { cadastrarVeiculoAcao, corrigirVeiculoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Veículos dos moradores · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('veiculos.ver')) return <p role="alert">Sua conta não tem permissão para o controle de veículos.</p>;
  const pode = permissoes.has('veiculos.gerenciar');
  const { ok, erro } = await searchParams;
  const veiculos = await listarVeiculos(pool, ctx);
  const unidades = await comOrganizacao(pool, ctx.organizacaoId, async (c) =>
    (await c.query<{ id: string; identificador: string }>('SELECT id, identificador FROM cadastro.unidades ORDER BY identificador')).rows,
  );

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Veículos dos moradores</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="lista-veiculos">
        <header className="perfis-faixa"><span id="lista-veiculos">Veículos cadastrados ({veiculos.length})</span></header>
        {veiculos.length === 0 ? (
          <p>Nenhum veículo cadastrado.</p>
        ) : (
          <table>
            <thead><tr><th>Unidade</th><th>Placa</th><th>Modelo</th><th>Cor</th></tr></thead>
            <tbody>
              {veiculos.map((v) => (
                <tr key={v.id}>
                  <td>{v.unidade}</td><td>{v.placa}</td><td>{v.modelo}</td><td>{v.cor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {pode && (
        <section className="perfis-bloco" aria-labelledby="novo-veiculo">
          <header className="perfis-faixa"><span id="novo-veiculo">Cadastrar veículo</span></header>
          <form action={cadastrarVeiculoAcao}>
            <label>Unidade
              <select name="unidadeId" required defaultValue="">
                <option value="" disabled>Escolha</option>
                {unidades.map((u) => <option key={u.id} value={u.id}>{u.identificador}</option>)}
              </select>
            </label>
            <label>Placa <input name="placa" required maxLength={8} placeholder="ABC1D23" /></label>
            <label>Modelo <input name="modelo" required maxLength={80} /></label>
            <label>Cor <input name="cor" required maxLength={30} /></label>
            <button type="submit">Cadastrar</button>
          </form>
        </section>
      )}

      {pode && veiculos.map((v) => (
        <section key={v.id} className="perfis-bloco" aria-label={`Corrigir ${v.placa}`}>
          <details>
            <summary>Corrigir {v.placa}</summary>
            <form action={corrigirVeiculoAcao}>
              <input type="hidden" name="id" value={v.id} />
              <label>Unidade
                <select name="unidadeId" required defaultValue={v.unidadeId}>
                  {unidades.map((u) => <option key={u.id} value={u.id}>{u.identificador}</option>)}
                </select>
              </label>
              <label>Placa <input name="placa" required maxLength={8} defaultValue={v.placa} /></label>
              <label>Modelo <input name="modelo" required maxLength={80} defaultValue={v.modelo} /></label>
              <label>Cor <input name="cor" required maxLength={30} defaultValue={v.cor} /></label>
              <button type="submit">Salvar</button>
            </form>
          </details>
        </section>
      ))}
    </div>
  );
}
