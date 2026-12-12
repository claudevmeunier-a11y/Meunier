'use client';

import Link from 'next/link';
import { useRef } from 'react';

// Fecha o painel ao escolher uma opção. O cabeçalho fica no layout raiz e não é
// recriado na navegação, então sem isto o <details> continuaria aberto na tela seguinte.
export function PainelLogin() {
  const ref = useRef<HTMLDetailsElement>(null);

  function fechar() {
    if (ref.current) ref.current.open = false;
  }

  return (
    <details className="login-escolha" ref={ref}>
      <summary className="login-botao">Login</summary>
      <div className="login-painel">
        <p>Onde você quer entrar?</p>
        <ul>
          <li><Link href="/entrar?destino=/portal" onClick={fechar}>Sou morador</Link></li>
          <li><Link href="/entrar?destino=/admin" onClick={fechar}>Administração</Link></li>
          <li><Link href="/entrar?destino=/admin/servicos" onClick={fechar}>Setor de Obras</Link></li>
          <li><Link href="/entrar?destino=/admin/posse" onClick={fechar}>Administradora</Link></li>
          <li><Link href="/acompanhamento" onClick={fechar}>Acompanhar meu pedido</Link></li>
        </ul>
      </div>
    </details>
  );
}
