import { notFound } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { trocarSenhaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Meu perfil · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const { erro } = await searchParams;
  const r = await obterPool().query('SELECT nome, email FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const conta = r.rows[0] as { nome: string; email: string } | undefined;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Meu perfil</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="dados-conta">
        <header className="perfis-faixa">
          <span id="dados-conta">Dados da conta</span>
        </header>
        <div className="perfis-conteudo">
          <p><strong>Nome:</strong> {conta?.nome ?? '—'}</p>
          <p><strong>E-mail:</strong> {conta?.email ?? '—'}</p>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="senha-titulo">
        <header className="perfis-faixa">
          <span id="senha-titulo">Trocar senha</span>
        </header>
        <form action={trocarSenhaAcao} className="perfis-conteudo">
          <p><label>Senha atual<br /><input name="senhaAtual" type="password" required autoComplete="current-password" /></label></p>
          <p><label>Nova senha (mínimo 8 caracteres)<br /><input name="novaSenha" type="password" required minLength={8} autoComplete="new-password" /></label></p>
          <p><label>Repita a nova senha<br /><input name="confirmacao" type="password" required minLength={8} autoComplete="new-password" /></label></p>
          <p><small>Ao trocar, você sai de todos os dispositivos e precisa entrar de novo.</small></p>
          <button className="botao" type="submit">Trocar senha</button>
        </form>
      </section>
    </div>
  );
}
