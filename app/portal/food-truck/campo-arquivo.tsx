'use client';
import { useRef, useState } from 'react';

/** Campo de anexo da ficha: permite excluir o arquivo escolhido antes de salvar. */
export function CampoArquivo({ anexado }: { anexado?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [escolhido, setEscolhido] = useState('');
  return (
    <span className="ft-arquivo">
      <input
        ref={ref}
        id="ft-documento"
        type="file"
        name="documento"
        accept="application/pdf,image/jpeg,image/png"
        required={!anexado}
        onChange={(e) => setEscolhido(e.target.files?.[0]?.name ?? '')}
      />
      {escolhido && (
        <button
          type="button"
          className="botao-discreto"
          onClick={() => {
            if (ref.current) ref.current.value = '';
            setEscolhido('');
          }}
        >
          Excluir arquivo escolhido
        </button>
      )}
    </span>
  );
}
