'use client';
import { useRef, useState } from 'react';

type Opcao = { valor: string; rotulo: string };

/** Lista recolhível com seleção múltipla; cada opção marcada é enviada no mesmo formulário. */
export function TiposComidaDropdown({ opcoes, selecionados }: { opcoes: Opcao[]; selecionados: readonly string[] }) {
  const detalhes = useRef<HTMLDetailsElement>(null);
  const [tipos, setTipos] = useState<string[]>([...selecionados]);
  const rotulos = opcoes.filter((opcao) => tipos.includes(opcao.valor)).map((opcao) => opcao.rotulo).join(', ');
  return (
    <details className="ft-tipos-dropdown" ref={detalhes}>
      <summary title={rotulos || 'Selecione os tipos de comida'}><span>{rotulos || 'Selecione os tipos de comida'}</span></summary>
      <div className="ft-tipos-opcoes" role="group" aria-label="Tipos de comida (seleção múltipla)">
        {opcoes.map(({ valor, rotulo }, i) => (
          <label key={valor}>
            <input type="checkbox" name="tiposAlimento" value={valor} checked={tipos.includes(valor)}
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
