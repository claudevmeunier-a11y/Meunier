'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

// Fecha o painel ao escolher uma opção, ao tocar fora dele ou ao usar outro item do menu.
// O cabeçalho fica no layout raiz e não é recriado na navegação, então sem isto o <details> continuaria aberto.
export function PainelLogin() {
  const ref = useRef<HTMLDetailsElement>(null);

  function fechar() {
    if (ref.current) ref.current.open = false;
  }

  useEffect(() => {
    function aoClicar(evento: MouseEvent) {
      const painel = ref.current;
      if (painel?.open && evento.target instanceof Node && !painel.contains(evento.target)) {
        painel.open = false;
      }
    }
    document.addEventListener('click', aoClicar);
    return () => document.removeEventListener('click', aoClicar);
  }, []);

  return (
    <details className="login-escolha" ref={ref}>
      <summary className="login-botao">Login</summary>
      <div className="login-painel">
        <p>Onde você quer entrar?</p>
        <ul>
          <li><Link href="/entrar?destino=/portal" onClick={fechar}>Morador</Link></li>
          <li><Link href="/entrar?destino=/admin" onClick={fechar}>Funcionário</Link></li>
          <li><Link href="/entrar?destino=/admin/posse" onClick={fechar}>Administradora</Link></li>
        </ul>
      </div>
    </details>
  );
}
