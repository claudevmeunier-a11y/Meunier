'use client';
import { useState, type ReactNode } from 'react';

/**
 * Ficha única: dados (leitura) ou o formulário de edição no mesmo lugar, e os botões sempre no final.
 * Ações da ficha:
 * - fechada: "Editar dados" (dourado) e "Trocar senha" (vermelho);
 * - editando: "Salvar" (verde, envia a ficha), "Cancelar" (vermelho) e "Trocar senha" (dourado);
 * - trocando a senha ou o e-mail de acesso: "Editar dados" (dourado) e "Cancelar" (vermelho), com o quadro abaixo.
 */
export function EditarFicha({ children, senha, email, leitura }: { children: ReactNode; senha?: ReactNode; email?: ReactNode; leitura?: ReactNode }) {
  const [aberto, setAberto] = useState<'dados' | 'senha' | 'email' | null>(null);
  return (
    <div className="ft-ficha-editar">
      {aberto === 'dados' ? <div id="ft-editar-form">{children}</div> : leitura}
      {aberto === 'senha' && <div id="ft-trocar-senha">{senha}</div>}
      {aberto === 'email' && <div id="ft-trocar-email">{email}</div>}
      <div className="ft-editar-acoes">
        {aberto === 'dados' ? (
          <button type="submit" form="form-ficha" className="ft-acao-btn ft-acao-azul">Salvar</button>
        ) : (
          <button type="button" className="ft-acao-btn ft-acao-ouro" aria-controls="ft-editar-form" onClick={() => setAberto('dados')}>Editar dados</button>
        )}
        {aberto && <button type="button" className="ft-acao-btn ft-acao-vermelho" onClick={() => setAberto(null)}>Cancelar</button>}
        {senha && aberto !== 'senha' && (
          <button type="button" className="ft-acao-btn ft-acao-ouro" aria-controls="ft-trocar-senha" onClick={() => setAberto('senha')}>Trocar senha</button>
        )}
        {email && aberto !== 'email' && (
          <button type="button" className="ft-acao-btn ft-acao-ouro" aria-controls="ft-trocar-email" onClick={() => setAberto('email')}>Trocar e‑mail</button>
        )}
      </div>
    </div>
  );
}
