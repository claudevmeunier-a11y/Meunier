'use client';
import { type ChangeEvent } from 'react';
import { InputSenha } from '@/src/site/input-senha';

/** Campo de senha com botão de olho para mostrar ou ocultar o texto digitado. */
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
  return (
    <p className="campo">
      <label>
        {rotulo}
        <br />
        <InputSenha
          name={name}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          {...(onChange ? { value: valor ?? '', onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value) } : {})}
        />
      </label>
    </p>
  );
}
