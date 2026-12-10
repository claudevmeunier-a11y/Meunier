import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Cabecalho, Rodape } from '@/src/site/componentes';
import './globals.css';

export const metadata: Metadata = {
  title: 'Golden Park Ecolazer Residence',
  description: 'Site institucional do Golden Park Ecolazer Residence, em Mirassol.',
};

export default function RaizLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <Cabecalho />
        <main id="conteudo">{children}</main>
        <Rodape />
      </body>
    </html>
  );
}
