'use client';
import { useState } from 'react';
import { formatarTelefone } from '@/src/site/telefone';

/** Telefone/WhatsApp com formatação enquanto digita (ex.: 17 9 96022503). O servidor guarda só os números. */
export function CampoTelefone({ name, valorInicial, required }: { name: string; valorInicial?: string; required?: boolean }) {
  const [valor, setValor] = useState(formatarTelefone(valorInicial ?? ''));
  return (
    <input type="tel" name={name} required={required} inputMode="numeric" maxLength={14} placeholder="17 9 96022503" autoComplete="tel-national"
      value={valor} onChange={(e) => setValor(formatarTelefone(e.target.value))} />
  );
}
