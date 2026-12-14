'use client';
import { useActionState } from 'react';
import { analisarAcao, confirmarAcao, type EstadoImportacao } from './acoes';

const ROTULO: Record<string, string> = { ok: 'Será importada', erro: 'Erro (não será importada)', ja_existe: 'Já cadastrada (será ignorada)' };
const inicial: EstadoImportacao = {};

export function FormularioImportacao() {
  const [analise, analisar, analisando] = useActionState(analisarAcao, inicial);
  const [confirmacao, confirmar, confirmando] = useActionState(confirmarAcao, inicial);

  if (confirmacao.resultado) {
    return (
      <p role="status">
        Importação concluída: {confirmacao.resultado.importadas} unidade(s) importada(s), {confirmacao.resultado.ignoradas} ignorada(s).
      </p>
    );
  }

  const validas = analise.linhas?.filter((l) => l.situacao === 'ok').length ?? 0;

  return (
    <>
      {!analise.linhas && (
        <form action={analisar} className="cartao">
          <p>
            <label>Arquivo CSV (colunas: identificador; tipo; agrupamento; numero; logradouro; complemento)<br />
              <input type="file" name="arquivo" accept=".csv,text/csv" />
            </label>
          </p>
          <p><label>Ou cole o conteúdo aqui<br /><textarea name="texto" rows={6} className="perfis-largura-total" /></label></p>
          {analise.erro && <p role="alert">{analise.erro}</p>}
          <button className="botao" type="submit" disabled={analisando}>Analisar arquivo</button>
        </form>
      )}

      {analise.linhas && (
        <section aria-labelledby="previa">
          <h2 id="previa">Prévia: {validas} de {analise.linhas.length} linha(s) serão importadas</h2>
          <table>
            <thead><tr><th>Linha</th><th>Identificador</th><th>Tipo</th><th>Situação</th></tr></thead>
            <tbody>
              {analise.linhas.map((l) => (
                <tr key={l.linha}>
                  <td>{l.linha}</td>
                  <td>{l.dados.identificador}</td>
                  <td>{l.dados.tipo}</td>
                  <td>{ROTULO[l.situacao]}{l.erros.length ? ` — ${l.erros.join('; ')}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {confirmacao.erro && <p role="alert">{confirmacao.erro}</p>}
          <form action={confirmar}>
            <input type="hidden" name="csv" value={analise.csv ?? ''} />
            <button className="botao" type="submit" disabled={confirmando || validas === 0}>
              Confirmar importação de {validas} unidade(s)
            </button>
          </form>
        </section>
      )}
    </>
  );
}
