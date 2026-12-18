'use client';
import { useState, type ReactNode } from 'react';

/** "Editar dados" no padrão do botão Salvar ficha; aberto, mostra "Cancelar" (vermelho) ao lado e o formulário abaixo. */
export function EditarFicha({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="ft-ficha-editar">
      <div className={`ft-editar-acoes${aberto ? ' is-aberto' : ''}`}>
        <button type="button" className="perfis-cadastrar" aria-expanded={aberto} aria-controls="ft-editar-form" onClick={() => setAberto(true)}>Editar dados</button>
        {aberto && <button type="button" className="ft-btn-cancelar-edicao" onClick={() => setAberto(false)}>Cancelar</button>}
      </div>
      {aberto && <div id="ft-editar-form">{children}</div>}
    </div>
  );
}
