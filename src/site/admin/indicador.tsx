import Link from 'next/link';
import type { ReactNode } from 'react';

/** Indicador gerencial no padrão do Painel Administrativo (classes painel-indicador). */
export function IndicadorGerencial({ href, rotulo, valor, periodo, icone, tom, ativo = false }: {
  href: string; rotulo: string; valor: number; periodo: string; icone: ReactNode; tom: 'verde' | 'dourado' | 'vermelho'; ativo?: boolean;
}) {
  return (
    <Link href={href} className={`painel-indicador${ativo ? ' painel-indicador-ativo' : ''}`} aria-current={ativo ? 'true' : undefined}>
      <span className={`painel-ind-icone painel-ind-${tom}`}>{icone}</span>
      <span className="painel-ind-texto">
        <span>{rotulo}</span>
        <strong className={tom === 'vermelho' && valor ? 'painel-ind-alerta' : undefined}>{valor}</strong>
        <small>{periodo}</small>
      </span>
    </Link>
  );
}
