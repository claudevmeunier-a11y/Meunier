'use client';
import { useState, type ReactNode } from 'react';

/**
 * Ações da ficha:
 * - fechada: "Editar dados" (dourado) e "Trocar senha" (vermelho);
 * - editando: "Salvar" (verde, envia a ficha), "Cancelar" (vermelho) e "Trocar senha" (dourado);
 * - trocando a senha: "Editar dados" (dourado) e "Cancelar" (vermelho), com o quadro de senha abaixo.
 */
export function EditarFicha({ children, senha }: { children: ReactNode; senha?: ReactNode }) {
  const [aberto, setAberto] = useState<'dados' | 'senha' | null>(null);
  return (
    <div className="ft-ficha-editar">
      <div className="ft-editar-acoes">
        {aberto === 'dados' ? (
          <button type="submit" form="form-ficha" className="ft-acao-btn ft-acao-verde">Salvar</button>
        ) : (
          <button type="button" className="ft-acao-btn ft-acao-ouro" aria-controls="ft-editar-form" onClick={() => setAberto('dados')}>Editar dados</button>
        )}
        {aberto && <button type="button" className="ft-acao-btn ft-acao-vermelho" onClick={() => setAberto(null)}>Cancelar</button>}
        {senha && aberto !== 'senha' && (
          <button type="button" className={`ft-acao-btn ${aberto === 'dados' ? 'ft-acao-ouro' : 'ft-acao-vermelho'}`} aria-controls="ft-trocar-senha" onClick={() => setAberto('senha')}>Trocar senha</button>
        )}
      </div>
      {aberto === 'dados' && <div id="ft-editar-form">{children}</div>}
      {aberto === 'senha' && <div id="ft-trocar-senha">{senha}</div>}
    </div>
  );
}
