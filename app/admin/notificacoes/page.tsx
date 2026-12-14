import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { LayoutAdmin } from '@/src/site/admin/layout-admin';
import { notificacoesAdministracao, JANELA_DIAS } from '@/src/painel/notificacoes';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { abrirNotificacaoAcao, marcarTodasLidasAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notificações · Administração · Golden Park Ecolazer Residence' };

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { ok } = await searchParams;
  const lista = await notificacoesAdministracao(obterPool(), ctx, hojeSaoPaulo());
  const naoLidas = lista.filter((n) => !n.lida).length;
  return (
    <LayoutAdmin ctx={ctx}>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Notificações</h1>
          <p className="painel-data">Últimos {JANELA_DIAS} dias · {naoLidas} não {naoLidas === 1 ? 'lida' : 'lidas'}</p>
        </div>
        {naoLidas > 0 && <form action={marcarTodasLidasAcao}><button type="submit" className="botao">Marcar todas como lidas</button></form>}
      </div>
      {ok && <p className="perfis-aviso" role="status">Todas as notificações foram marcadas como lidas.</p>}
      <section className="painel-cartao" aria-label="Histórico de notificações">
        {lista.length === 0 && <p className="perfis-vazio">Nenhuma notificação.</p>}
        <ul className="notif-lista">
          {lista.map((n) => (
            <li key={n.chave} className={n.lida ? undefined : 'is-nao-lida'}>
              <form action={abrirNotificacaoAcao}>
                <input type="hidden" name="chave" value={n.chave} />
                <button type="submit">
                  <strong>{n.titulo}</strong>
                  <span>{n.texto}</span>
                  <small>{quando(n.quando)}{n.lida ? '' : ' · não lida'}</small>
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </LayoutAdmin>
  );
}
