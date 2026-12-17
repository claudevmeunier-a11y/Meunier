import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { Cabecalho, Rodape } from '@/src/site/componentes';
import { marcaDoSite } from '@/src/site/marca';
import { RegistroServiceWorker } from '@/src/site/registro-sw';
import { BarraInferior } from '@/src/site/barra-inferior';
import { sessaoBase } from '@/src/site/sessao';
import { cookies } from 'next/headers';
import { COOKIE_TEMA, lerTema } from '@/src/site/tema';
import './globals.css';
import './tema-escuro.css';

const corpo = Inter({ subsets: ['latin'], variable: '--fonte-corpo', display: 'swap' });

export const metadata: Metadata = {
  title: 'Golden Park Ecolazer Residence',
  description: 'Site institucional do Golden Park Ecolazer Residence, em Mirassol.',
  applicationName: 'Golden Park',
  appleWebApp: { capable: true, title: 'Golden Park', statusBarStyle: 'default' },
  icons: { icon: '/marca/icone-192.png', apple: '/marca/icone-192.png' },
};

export const viewport = { themeColor: '#1f3d2b', width: 'device-width', initialScale: 1 };

export default async function RaizLayout({ children }: { children: ReactNode }) {
  const logado = Boolean(await sessaoBase());
  const tema = logado ? lerTema((await cookies()).get(COOKIE_TEMA)?.value) : 'claro';
  const marca = await marcaDoSite();
  const cssMarca = marca ? `:root{--verde-escuro:${marca.corPrincipal};--dourado:${marca.corDestaque};}` : null;
  return (
    <html lang="pt-BR" className={corpo.variable} data-tema={tema} suppressHydrationWarning>
      <body className={logado ? 'com-barra-inferior' : undefined}>
        {cssMarca && <style dangerouslySetInnerHTML={{ __html: cssMarca }} />}
        {!logado && <Cabecalho />}
        <main id="conteudo">{children}</main>
        {!logado && <Rodape />}
        {logado && <BarraInferior />}
        <RegistroServiceWorker />
      </body>
    </html>
  );
}
