'use client';
import { useActionState } from 'react';
import { analisarProprietariosAcao, confirmarProprietariosAcao, type EstadoProprietarios } from './acoes';

const inicial: EstadoProprietarios = {};

export function FormularioProprietarios() {
  const [analise, analisar, analisando] = useActionState(analisarProprietariosAcao, inicial);
  const [confirmacao, confirmar, confirmando] = useActionState(confirmarProprietariosAcao, inicial);

  if (confirmacao.resultado) {
    const r = confirmacao.resultado;
    return <p role="status">Importação concluída: {r.pessoas} pessoa(s) lançada(s) em {r.lancados} vínculo(s) com unidades; {r.ignoradas} linha(s) ignorada(s).</p>;
  }

  return (
    <>
      {analise.total === undefined && (
        <form action={analisar} className="cartao">
          <p>
            <label>Arquivo CSV da lista de membros (colunas: Nome; CPF; Unidade(s); E-mail; Telefone)<br />
              <input type="file" name="arquivo" accept=".csv,text/csv" />
            </label>
          </p>
          <p><label>Ou cole o conteúdo aqui<br /><textarea name="texto" rows={6} className="perfis-largura-total" /></label></p>
          {analise.erro && <p role="alert">{analise.erro}</p>}
          <button className="botao" type="submit" disabled={analisando}>Analisar arquivo</button>
        </form>
      )}

      {analise.total !== undefined && (
        <section aria-labelledby="previa">
          <h2 id="previa">Prévia: {analise.validas} de {analise.total} pessoa(s), {analise.lancamentos} lançamento(s) em unidades</h2>
          {analise.pendencias!.length === 0 ? <p>Nenhuma pendência: todas as linhas serão lançadas.</p> : (
            <table>
              <thead><tr><th>Linha</th><th>Nome</th><th>Unidade(s)</th><th>Situação</th></tr></thead>
              <tbody>
                {analise.pendencias!.map((l) => (
                  <tr key={l.linha}>
                    <td>{l.linha}</td>
                    <td>{l.nome}</td>
                    <td>{l.unidades.join(', ')}</td>
                    <td>{l.situacao === 'erro' ? 'Não será lançada' : 'Lançada em parte'} — {[...l.erros, ...l.avisos].join('; ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {confirmacao.erro && <p role="alert">{confirmacao.erro}</p>}
          <form action={confirmar}>
            <input type="hidden" name="csv" value={analise.csv ?? ''} />
            <button className="botao" type="submit" disabled={confirmando || !analise.lancamentos}>
              Confirmar {analise.lancamentos} lançamento(s)
            </button>
          </form>
        </section>
      )}
    </>
  );
}
