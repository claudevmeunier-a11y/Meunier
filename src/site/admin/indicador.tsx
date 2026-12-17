import Link from 'next/link';
import type { ReactNode } from 'react';

/** Indicador gerencial no padrão do Painel Administrativo (classes painel-indicador), em versão compacta: número na linha do título. */
export function IndicadorGerencial({ href, rotulo, valor, periodo, icone, tom, ativo = false }: {
  href: string; rotulo: string; valor: number; periodo: string; icone: ReactNode; tom: 'verde' | 'dourado' | 'vermelho'; ativo?: boolean;
}) {
  return (
    <Link href={href} className={`painel-indicador painel-indicador-compacto${ativo ? ' painel-indicador-ativo' : ''}`} aria-current={ativo ? 'true' : undefined}>
      <span className={`painel-ind-icone painel-ind-${tom}`}>{icone}</span>
      <span className="painel-ind-texto">
        <span>{rotulo}{'\u00a0\u00a0'}<strong className={tom === 'vermelho' && valor ? 'painel-ind-alerta' : undefined}>{valor}</strong></span>
        <small>{periodo}</small>
      </span>
    </Link>
  );
}
