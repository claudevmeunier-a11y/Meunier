import { pedidosParaVerificarPosse } from '@/src/servicos/posse';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { BarraProgresso } from '@/src/site/barra_progresso';
import { verificarPosseAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Posse e aluguel · Administração' };

const ROTULO = { aceita: 'Aceita', reprovada: 'Reprovada' } as const;

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('posse.verificar')) return <p role="alert">Sua conta não tem permissão para verificar posse.</p>;
  const { ok, erro } = await searchParams;
  const pedidos = await pedidosParaVerificarPosse(pool, ctx);

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Documento de posse e de aluguel</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
      </div>

      <section className="perfis-bloco" aria-label="Pedidos aguardando verificação">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6" /></svg>
          <span>{pedidos.length === 1 ? '1 pedido aguardando verificação' : `${pedidos.length} pedidos aguardando verificação`}</span>
        </header>
        <div className="perfis-conteudo">
          <p>Confira o contrato enviado e registre a verificação. A aprovação da mudança continua com o Setor de Obras.</p>
          {ok && <p role="status" className="perfis-aviso">{ok}</p>}
          {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
        </div>
        {pedidos.length === 0 && <p className="perfis-vazio">Nenhum pedido aguardando verificação.</p>}
        <ul className="perfis-lista">
          {pedidos.map((p) => (
            <li key={p.id} className="perfis-linha" style={{ flexDirection: 'column', alignItems: 'stretch' }} aria-labelledby={`pedido-${p.id}`}>
              <div className="perfis-dados">
                <span className="perfis-nome" id={`pedido-${p.id}`}>{p.protocolo}</span>
                <span className="perfis-papel">Unidade {p.unidade_identificador} · {p.condicao === 'inquilino' ? 'inquilino' : 'proprietário'}</span>
                <span className="perfis-data">Contrato enviado: {p.contratos ?? 'nenhum ainda'}</span>
              </div>
              <BarraProgresso passos={[
                { titulo: 'Contrato', status: p.contratos ? 'concluido' : 'aguardando' },
                { titulo: 'Verificação', status: p.contratos ? 'em_andamento' : 'aguardando' },
                { titulo: 'Decisão', status: p.ultima_decisao === 'aceita' ? 'concluido' : p.ultima_decisao === 'reprovada' ? 'pendencia' : 'aguardando' },
              ]} />
              {p.ultima_decisao && (
                <p>
                  <span className={p.ultima_decisao === 'aceita' ? 'status status-ok' : 'status status-pendencia'}>{ROTULO[p.ultima_decisao]}</span>
                </p>
              )}
              <form action={verificarPosseAcao} className="perfis-conteudo">
                <input type="hidden" name="id" value={p.id} />
                <p>
                  <label>Observação interna<br />
                    <input name="observacao" maxLength={500} style={{ width: '100%' }} />
                  </label>
                </p>
                <p>
                  <button className="botao" type="submit" name="decisao" value="aceita">Aceitar posse</button>
                </p>
                <p>
                  <label>Motivo da reprovação<br />
                    <small>Obrigatório para reprovar. O solicitante recebe este texto por e-mail.</small><br />
                    <input name="motivo" maxLength={500} style={{ width: '100%' }} />
                  </label>
                </p>
                <p>
                  <button className="botao botao-perigo" type="submit" name="decisao" value="reprovada">Reprovar</button>
                </p>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
