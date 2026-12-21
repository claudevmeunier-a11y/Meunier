'use client';
import { useState } from 'react';

/** Campo de CPF que mostra os pontos e o traço enquanto a pessoa digita (000.000.000-00). */
export function CampoCpf({ placeholder, required = true }: { placeholder?: string; required?: boolean }) {
  const [valor, setValor] = useState('');
  function formatar(entrada: string): string {
    const d = entrada.replace(/\D/g, '').slice(0, 11);
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2');
  }
  return (
    <input
      type="text"
      name="cpf"
      required={required}
      inputMode="numeric"
      autoComplete="off"
      maxLength={14}
      value={valor}
      placeholder={placeholder ?? '000.000.000-00'}
      onChange={(e) => setValor(formatar(e.target.value))}
    />
  );
}
