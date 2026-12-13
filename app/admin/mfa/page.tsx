import { redirect } from 'next/navigation';
import { iniciarMfa } from '@/src/identidade/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { confirmarMfaAcao, sairAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ativar MFA · Administração' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');

  const pool = obterPool();
  const { ok, erro } = await searchParams;
  const ativo = (await pool.query('SELECT mfa_ativo FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId])).rows[0]?.mfa_ativo;

  // Gera um segredo novo enquanto o MFA ainda não foi confirmado.
  const segredo = ativo ? null : await iniciarMfa(pool, sessao.ctx.usuarioId);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Autenticação em dois fatores (MFA)</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-label="Situação do MFA">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          <span>A administração do site exige um código do aplicativo autenticador (ex.: Google Authenticator ou similar).</span>
        </header>
        <div className="perfis-conteudo">
          {ativo ? (
            <p>{sessao.mfaVerificado ? 'O MFA está ativo e verificado nesta sessão.' : 'O MFA já está ativo. Saia e entre novamente com o código para acessar a administração.'}</p>
          ) : (
            <>
              <p>No aplicativo, adicione uma conta com a chave abaixo (tipo: baseada em tempo):</p>
              <p><code>{segredo?.segredo}</code></p>
              <form action={confirmarMfaAcao}>
                <p><label>Código de 6 dígitos<br /><input name="codigo" inputMode="numeric" autoComplete="one-time-code" required /></label></p>
                <button className="botao" type="submit">Confirmar</button>
              </form>
            </>
          )}
        </div>
      </section>

      <form action={sairAcao}>
        <button type="submit">Sair</button>
      </form>
    </div>
  );
}
