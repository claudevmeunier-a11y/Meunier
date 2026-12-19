import { notFound, redirect } from 'next/navigation';
import { notificacoesDoPortal } from '@/src/cadastro/portal_unidade';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { marcarTodasLidasAcao } from './acoes';
import { sessaoBase } from '@/src/site/sessao';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notificações · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/unidade/notificacoes');
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('portal.acessar')) notFound();
  const avisos = await notificacoesDoPortal(pool, sessao.ctx);
  const naoLidas = avisos.filter((a) => !a.lida).length;
  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>Notificações</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {avisos.length === 0 ? (
        <p role="status" className="perfis-aviso">Você não tem notificações.</p>
      ) : (
        <section className="perfis-bloco portal-bloco" aria-label="Notificações">
          <p className="perfis-corpo">{naoLidas > 0 ? `${naoLidas} não lida(s)` : 'Tudo lido'}</p>
          {naoLidas > 0 && (
            <form action={marcarTodasLidasAcao}>
              <button className="botao-verde" type="submit">Marcar todas como lidas</button>
            </form>
          )}
          <ul className="perfis-lista">
            {avisos.map((a, i) => (
              <li className="perfis-linha" key={i} style={a.lida ? { opacity: 0.6 } : undefined}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{a.lida ? '' : '● '}{a.titulo}</span>
                  <span className="perfis-papel">{a.texto}</span>
                  <span className="perfis-data">{a.quando.toLocaleDateString('pt-BR')}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
