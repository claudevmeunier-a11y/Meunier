import { CATEGORIAS_BIBLIOTECA, listarLeituraPorPerfil } from '@/src/biblioteca/servico';
import { APRESENTACAO_CATEGORIA } from '@/src/biblioteca/apresentacao';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { salvarLeituraAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Leitura da biblioteca · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok, erro } = await searchParams;
  let dados: Awaited<ReturnType<typeof listarLeituraPorPerfil>>;
  try {
    dados = await listarLeituraPorPerfil(obterPool(), ctx);
  } catch {
    return <p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não pode configurar a leitura da biblioteca.</p>;
  }
  const marcado = (categoria: string, papelId: string) => dados.marcados.some((m) => m.categoria === categoria && m.papel_id === papelId);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Leitura da biblioteca por perfil</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <p className="perfis-corpo">Marque quais perfis podem ler cada tipo de documento. Administração e gestor leem tudo.</p>
      <form action={salvarLeituraAcao} className="perfis-bloco leitura-bloco">
        <div className="perfis-rolagem-x">
          <table className="perfis-tabela leitura-tabela">
            <thead>
              <tr>
                <th scope="col">Tipo de documento</th>
                {dados.papeis.map((p) => (
                  <th scope="col" key={p.id}>{p.nome}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CATEGORIAS_BIBLIOTECA.map((c) => (
                <tr key={c}>
                  <th scope="row">{APRESENTACAO_CATEGORIA[c].rotulo}</th>
                  {dados.papeis.map((p) => (
                    <td key={p.id}>
                      <label>
                        <input type="checkbox" name="leitura" value={`${c}|${p.id}`} defaultChecked={marcado(c, p.id)} aria-label={`${APRESENTACAO_CATEGORIA[c].rotulo} · ${p.nome}`} />
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="leitura-rodape"><button className="botao-verde" type="submit">Salvar leitura</button></p>
      </form>
    </div>
  );
}
