import type { ReactNode } from 'react';

/** Saudação padrão de todas as telas iniciais logadas (portal, Food Truck e administração). */
export function Saudacao({ nome, children, semOlivia }: { nome: string; children?: ReactNode; semOlivia?: boolean }) {
  return (
    <section className="inicio-topo" aria-label="Saudação">
      <div className="inicio-saudacao-linha">
        {!semOlivia && <img className="inicio-olivia" src="/marca/olivia-arvore.png" alt="Olivia" width={64} height={64} />}
        <p className="inicio-saudacao">{nome ? `Olá, ${nome}!` : 'Olá!'}</p>
      </div>
      {children}
    </section>
  );
}
