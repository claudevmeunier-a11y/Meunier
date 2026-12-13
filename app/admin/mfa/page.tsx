import { redirect } from 'next/navigation';
import { iniciarMfa } from '@/src/identidade/servico';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { confirmarMfaAcao, sairAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ativar MFA · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar');

  const pool = obterPool();
  const { ok, erro } = await searchParams;
  const ativo = (await pool.query('SELECT mfa_ativo FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId])).rows[0]?.mfa_ativo;

  // Gera um segredo novo enquanto o MFA ainda não foi confirmado.
  const segredo = ativo ? null : await iniciarMfa(pool, sessao.ctx.usuarioId);

  return (
    <>
      <h1>Autenticação em dois fatores (MFA)</h1>
      <p>A administração do site exige um código do aplicativo autenticador (ex.: Google Authenticator ou similar).</p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      {ativo ? (
        <p>{sessao.mfaVerificado ? 'O MFA está ativo e verificado nesta sessão.' : 'O MFA já está ativo. Saia e entre novamente com o código para acessar a administração.'}</p>
      ) : (
        <section className="cartao">
          <p>No aplicativo, adicione uma conta com a chave abaixo (tipo: baseada em tempo):</p>
          <p><code>{segredo?.segredo}</code></p>
          <form action={confirmarMfaAcao}>
            <p><label>Código de 6 dígitos<br /><input name="codigo" inputMode="numeric" autoComplete="one-time-code" required /></label></p>
            <button className="botao" type="submit">Confirmar</button>
          </form>
        </section>
      )}

      <form action={sairAcao}>
        <button type="submit">Sair</button>
      </form>
    </>
  );
}
