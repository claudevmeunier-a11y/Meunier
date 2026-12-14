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
    <p className="campo">
      <label>
        {rotulo}
        <br />
        <input
          name={name}
          type={visivel ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          {...(onChange ? { value: valor ?? '', onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value) } : {})}
        />
      </label>
      <label className="campo-mostrar">
        <input type="checkbox" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} />
        Mostrar senha
      </label>
    </p>
  );
}
