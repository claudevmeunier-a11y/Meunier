import Link from 'next/link';
import type React from 'react';
import { CONTEUDO } from './conteudo';
import { MENU_VISIVEL } from './menu';
import { obterPool } from '../nucleo/pool';
import { emailDoUsuario } from '../identidade/servico';
import { sessaoBase } from './sessao';
import { sairAcao } from './acoes-sessao';

export function AvisoProvisorio() {
  if (!CONTEUDO.provisorio) return null;
  return (
    <p className="aviso" role="note">
      Conteúdo provisório. Os textos e dados marcados com [ ] serão substituídos pelo conteúdo oficial.
    </p>
  );
}

const ICONES: Record<string, React.ReactNode> = {
  '/': (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>
  ),
  '/localizacao': (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
  ),
  '/contato': (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>
  ),
  '/entrar': (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></svg>
  ),
};

export async function Cabecalho() {
  const sessao = await sessaoBase();
  const email = sessao ? await emailDoUsuario(obterPool(), sessao.ctx.usuarioId) : null;
  return (
    <header className="cabecalho">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      <div className="cab-linha">
        <Link href="/" className="marca" aria-label="Página inicial">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/golden-park-ecolazer-texto-branco.png" alt="Golden Park Ecolazer Residence" width={300} height={208} />
        </Link>
        {email && (
          <div className="conta">
            <span>Conectado como: <strong>{email}</strong></span>
            <form action={sairAcao}>
              <button type="submit">Sair</button>
            </form>
          </div>
        )}
      </div>
      <nav aria-label="Principal">
        <ul className="menu">
          <li>
            <Link href="/">
              <span className="icone" aria-hidden="true">{ICONES['/']}</span>
              Início
            </Link>
          </li>
          {MENU_VISIVEL.map((item) => (
            <li key={item.href}>
              <Link href={item.href}>
                <span className="icone" aria-hidden="true">{ICONES[item.href]}</span>
                {item.rotulo}
              </Link>
            </li>
          ))}
          <li className="menu-acesso">
            <details className="login-escolha">
              <summary className="login-botao">Acesso restrito</summary>
              <div className="login-painel">
                <p>Onde você quer entrar?</p>
                <ul>
                  <li><Link href="/entrar?destino=/portal">Sou morador</Link></li>
                  <li><Link href="/entrar?destino=/admin">Administração</Link></li>
                  <li><Link href="/entrar?destino=/admin/servicos">Setor de Obras</Link></li>
                  <li><Link href="/entrar?destino=/admin/posse">Administradora</Link></li>
                  <li><Link href="/acompanhamento">Acompanhar meu pedido</Link></li>
                </ul>
              </div>
            </details>
          </li>
        </ul>
      </nav>
    </header>
  );
}

export function Rodape() {
  const ano = new Date().getFullYear();
  return (
    <footer className="rodape">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="rodape-logo" src="/marca/golden-park-ecolazer-texto-branco.png" alt="Golden Park Ecolazer Residence" width={180} height={125} />
      <p className="rodape-slogan">Natureza, lazer e qualidade de vida</p>
      <p>Mirassol · São Paulo · Brasil</p>
      <p className="rodape-direitos">© {ano} Associação Golden Park Ecolazer Residence. Todos os direitos reservados.</p>
    </footer>
  );
}
