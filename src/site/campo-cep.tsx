'use client';
import { useState } from 'react';

/** CEP com máscara. Ao completar 8 dígitos (ou ao sair do campo), preenche rua, bairro e cidade (ViaCEP). */
export function CampoCep() {
  const [valor, setValor] = useState('');
  const [aviso, setAviso] = useState('');

  function formatar(entrada: string): string {
    const d = entrada.replace(/\D/g, '').slice(0, 8);
    return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
  }

  async function buscar(campo: HTMLInputElement) {
    const digitos = campo.value.replace(/\D/g, '');
    if (digitos.length !== 8) return;
    const formulario = campo.form;
    if (!formulario) return;
    setAviso('Buscando endereço...');
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
      const dados = await resposta.json();
      if (dados.erro) {
        setAviso('CEP não encontrado. Preencha o endereço manualmente.');
        return;
      }
      (formulario.elements.namedItem('rua') as HTMLInputElement).value = dados.logradouro ?? '';
      (formulario.elements.namedItem('bairro') as HTMLInputElement).value = dados.bairro ?? '';
      (formulario.elements.namedItem('cidade') as HTMLInputElement).value = dados.localidade ?? '';
      (formulario.elements.namedItem('numero') as HTMLInputElement).focus();
      setAviso('');
    } catch {
      setAviso('Não foi possível buscar o CEP. Preencha o endereço manualmente.');
    }
  }

  return (
    <>
      <input
        type="text"
        name="cep"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={9}
        placeholder="00000-000"
        value={valor}
        onChange={(e) => {
          const novo = formatar(e.target.value);
          setValor(novo);
          // Busca assim que o CEP fica completo (8 dígitos), sem precisar sair do campo.
          if (novo.replace(/\D/g, '').length === 8 && novo !== valor) { const campo = e.currentTarget; setTimeout(() => buscar(campo), 0); }
        }}
        onBlur={(e) => buscar(e.currentTarget)}
      />
      {aviso && <span className="perfis-campo-ajuda" role="status">{aviso}</span>}
    </>
  );
}
