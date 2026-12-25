'use client';
import { useRef, useState } from 'react';

type Opcao = { valor: string; rotulo: string };

/**
 * Lista recolhível com seleção múltipla; cada opção marcada é enviada no mesmo formulário.
 * Com `maximo`, as demais opções ficam desabilitadas ao atingir o limite — é assim que o
 * tipo principal se mantém em no máximo dois, sem depender de o fornecedor ler o aviso.
 */
export function TiposComidaDropdown({ opcoes, selecionados, name = 'tiposAlimento', maximo, textoVazio = 'Selecione os tipos de comida' }: {
  opcoes: Opcao[];
  selecionados: readonly string[];
  name?: string;
  maximo?: number;
  textoVazio?: string;
}) {
  const detalhes = useRef<HTMLDetailsElement>(null);
  const [tipos, setTipos] = useState<string[]>([...selecionados]);
  const rotulos = opcoes.filter((opcao) => tipos.includes(opcao.valor)).map((opcao) => opcao.rotulo).join(', ');
  const cheio = maximo !== undefined && tipos.length >= maximo;
  return (
    <details className="ft-tipos-dropdown" ref={detalhes}>
      <summary title={rotulos || textoVazio}><span>{rotulos || textoVazio}</span></summary>
      <div className="ft-tipos-opcoes" role="group" aria-label={textoVazio}>
        {opcoes.map(({ valor, rotulo }, i) => (
          <label key={valor}>
            <input type="checkbox" name={name} value={valor} checked={tipos.includes(valor)}
              disabled={cheio && !tipos.includes(valor)}
              required={i === 0 && tipos.length === 0} onInvalid={() => { if (detalhes.current) detalhes.current.open = true; }}
              onChange={(e) => setTipos((atuais) => e.target.checked ? [...atuais, valor] : atuais.filter((v) => v !== valor))} />
            {rotulo}
          </label>
        ))}
      </div>
      <button type="button" className="ft-acao-btn ft-acao-verde ft-tipos-concluir" onClick={() => { if (detalhes.current) { detalhes.current.open = false; detalhes.current.querySelector('summary')?.focus(); } }}>Concluir</button>
    </details>
  );
}
