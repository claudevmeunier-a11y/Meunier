import { ACOES_OBRA, ETAPAS_OBRA, TIPOS_DOCUMENTO_OBRA, type AcaoObra, type DetalheProcessoObra } from '@/src/obras/processos';

/** Dados, documentos, histórico e ações de um processo de obra (morador e setores usam o mesmo bloco). */
export function ProcessoObraDetalhe({ processo: p, baseDocumento, acoes, agir }: {
  processo: DetalheProcessoObra;
  baseDocumento: string;
  acoes: AcaoObra[];
  agir: (fd: FormData) => Promise<void>;
}) {
  return (
    <>
      <section className="perfis-bloco" aria-label="Situação">
        <header className="perfis-faixa"><span>{ETAPAS_OBRA[p.etapa]}</span></header>
        <div className="perfis-conteudo">
          <p><strong>{p.titulo}</strong> · {p.unidade} · {p.protocolo}</p>
          <p>{p.descricao}</p>
        </div>
      </section>

      {acoes.length > 0 && (
        <section className="perfis-bloco" aria-label="Próximo passo">
          <header className="perfis-faixa"><span>Próximo passo</span></header>
          <form action={agir} className="perfis-conteudo">
            <input type="hidden" name="id" value={p.id} />
            <label>Mensagem<textarea name="mensagem" rows={3} maxLength={3000} /></label>
            {acoes.map((a) => <button key={a} type="submit" name="acao" value={a} className="botao">{ACOES_OBRA[a].rotulo}</button>)}
          </form>
        </section>
      )}

      <section className="perfis-bloco" aria-label="Documentos">
        <header className="perfis-faixa"><span>Documentos</span></header>
        <ul className="perfis-lista">
          {p.documentos.map((d) => (
            <li className="perfis-linha" key={d.id}>
              <div className="perfis-dados">
                <span className="perfis-nome">{TIPOS_DOCUMENTO_OBRA[d.tipo]}</span>
                <span className="perfis-data">{d.nome} · {d.enviadoEm}</span>
                <a href={`${baseDocumento}/${d.id}`}>Baixar</a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-label="Andamento">
        <header className="perfis-faixa"><span>Andamento</span></header>
        <ul className="perfis-lista">
          {p.historico.map((h, i) => (
            <li className="perfis-linha" key={i}>
              <div className="perfis-dados">
                <span className="perfis-nome">{h.acao}</span>
                <span className="perfis-data">{h.quando}{h.autor && ` · ${h.autor}`}</span>
                {h.mensagem && <span className="perfis-papel">{h.mensagem}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
