import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { Cabecalho, Rodape } from '@/src/site/componentes';
import { marcaDoSite } from '@/src/site/marca';
import { RegistroServiceWorker } from '@/src/site/registro-sw';
import { BarraInferior } from '@/src/site/barra-inferior';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import './globals.css';

const titulos = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--fonte-titulos', display: 'swap' });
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
  const sessao = await sessaoBase();
  const logado = Boolean(sessao);
  // Aba da Biblioteca na barra inferior: só para quem lê a biblioteca (o servidor confere de novo na página).
  const biblioteca = sessao
    ? await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, async (c) => {
        const p = await permissoesEfetivas(c, sessao.ctx);
        return p.has('portal.acessar') && p.has('biblioteca.ver');
      })
    : false;
  const marca = await marcaDoSite();
  const cssMarca = marca ? `:root{--verde-escuro:${marca.corPrincipal};--dourado:${marca.corDestaque};}` : null;
  return (
    <html lang="pt-BR" className={`${titulos.variable} ${corpo.variable}`}>
      <body className={logado ? 'com-barra-inferior' : undefined}>
        {cssMarca && <style dangerouslySetInnerHTML={{ __html: cssMarca }} />}
        {!logado && <Cabecalho />}
        <main id="conteudo">{children}</main>
        {!logado && <Rodape />}
        {logado && <BarraInferior biblioteca={biblioteca} />}
        <RegistroServiceWorker />
      </body>
    </html>
  );
}
