import Link from 'next/link';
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

export async function Cabecalho() {
  const sessao = await sessaoBase();
  const email = sessao ? await emailDoUsuario(obterPool(), sessao.ctx.usuarioId) : null;
  return (
    <header className="cabecalho">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      <div className="cab-linha">
        <Link href="/" className="marca" aria-label="Página inicial">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/golden-park-ecolazer.png" alt="Golden Park Ecolazer Residence" width={300} height={208} />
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
          {MENU_VISIVEL.map((item) => (
            <li key={item.href}>
              <Link href={item.href}>{item.rotulo}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export function Rodape() {
  return (
    <footer className="rodape">
      <p>{CONTEUDO.nomeOficial} · {CONTEUDO.localidade}</p>
      <p>© Golden Park Ecolazer Residence</p>
      <p><a className="botao botao-secundario" href="/entrar">Acesso restrito: diretoria e funcionários</a></p>
    </footer>
  );
}
