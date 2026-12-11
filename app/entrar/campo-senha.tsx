'use client';
import { useState, type ChangeEvent } from 'react';

/** Campo de senha com botão para mostrar ou ocultar o texto digitado. */
export function CampoSenha({
  name, rotulo, autoComplete, minLength, valor, onChange,
}: {
  name: string;
  rotulo: string;
  autoComplete: string;
  minLength?: number;
  valor?: string;
  onChange?: (valor: string) => void;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <p>
      <label>
        {rotulo}
        <br />
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            name={name}
            type={visivel ? 'text' : 'password'}
            required
            minLength={minLength}
            autoComplete={autoComplete}
            autoCapitalize="none"
            spellCheck={false}
            style={{ flex: 1 }}
            {...(onChange ? { value: valor ?? '', onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value) } : {})}
          />
          <button type="button" className="botao-discreto" onClick={() => setVisivel((v) => !v)} aria-pressed={visivel}>
            {visivel ? 'Ocultar' : 'Mostrar'}
          </button>
        </span>
      </label>
    </p>
  );
}
