'use client';
import { useState, type ReactNode } from 'react';

/**
 * Ações da ficha: "Editar dados" (amarelo) e "Trocar senha" (vermelho) lado a lado.
 * Cada um abre o seu quadro abaixo; "Cancelar" fecha sem salvar.
 */
export function EditarFicha({ children, senha }: { children: ReactNode; senha?: ReactNode }) {
  const [aberto, setAberto] = useState<'dados' | 'senha' | null>(null);
  return (
    <div className="ft-ficha-editar">
      <div className="ft-editar-acoes">
        <button type="button" className="botao-verde" aria-expanded={aberto === 'dados'} aria-controls="ft-editar-form" onClick={() => setAberto('dados')}>Editar dados</button>
        {senha && <button type="button" className="ft-btn-cancelar-edicao" aria-expanded={aberto === 'senha'} aria-controls="ft-trocar-senha" onClick={() => setAberto('senha')}>Trocar senha</button>}
        {aberto && <button type="button" className="botao-discreto" onClick={() => setAberto(null)}>Cancelar</button>}
      </div>
      {aberto === 'dados' && <div id="ft-editar-form">{children}</div>}
      {aberto === 'senha' && <div id="ft-trocar-senha">{senha}</div>}
    </div>
  );
}
