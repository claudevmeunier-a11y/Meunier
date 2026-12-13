import type { MatrizControle } from '@/src/identidade/controle_perfis';
import { PERFIL_GESTOR } from '@/src/identidade/controle_perfis';
import { salvarPerfisAcao } from './perfis-acoes';

/** Matriz de áreas × perfis. Cada caixa marcada liga a área para o perfil. */
export function FormularioControlePerfis({ matriz }: { matriz: MatrizControle }) {
  const grupos = [...new Set(matriz.linhas.map((l) => l.grupo))];
  return (
    <form action={salvarPerfisAcao}>
      {grupos.map((grupo) => (
        <div key={grupo}>
          <h3>{grupo}</h3>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Área</th>
                  {matriz.perfis.map((p) => (
                    <th scope="col" key={p.codigo}>{p.nome}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matriz.linhas.filter((l) => l.grupo === grupo).map((l) => (
                  <tr key={l.funcionalidade}>
                    <th scope="row">{l.titulo}</th>
                    {matriz.perfis.map((p) => {
                      const gestor = p.codigo === PERFIL_GESTOR;
                      const ligado = gestor || l.perfis.includes(p.codigo);
                      return (
                        <td key={p.codigo}>
                          <label>
                            <input
                              type="checkbox"
                              name={`p|${p.codigo}|${l.permissao}`}
                              defaultChecked={ligado}
                              disabled={gestor}
                              aria-label={`${l.titulo} para ${p.nome}`}
                            />
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <button className="perfis-cadastrar" type="submit">Salvar permissões</button>
    </form>
  );
}
