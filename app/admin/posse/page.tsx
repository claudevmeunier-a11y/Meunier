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

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('posse.verificar')) return <p role="alert">Sua conta não tem permissão para verificar posse.</p>;
  const { ok, erro } = await searchParams;
  const pedidos = await pedidosParaVerificarPosse(pool, ctx);

  return (
    <div className="tela-admin">
      <header className="pagina-cabecalho">
        <div className="pagina-cabecalho-texto">
          <h1>Documento de posse e de aluguel</h1>
          <p>Confira o contrato enviado e registre a verificação. A aprovação da mudança continua com o Setor de Obras.</p>
        </div>
      </header>
      <div className="trilha-situacao">
        <span className="trilha-situacao-icone" aria-hidden="true">{pedidos.length}</span>
        <div>
          <h2>{pedidos.length === 1 ? '1 pedido aguardando verificação' : `${pedidos.length} pedidos aguardando verificação`}</h2>
          <p>Verifique o contrato de cada pedido e registre aceite ou reprovação.</p>
        </div>
      </div>
      {ok && <p className="mensagem mensagem-ok" role="status">{ok}</p>}
      {erro && <p className="mensagem mensagem-erro" role="alert">{erro}</p>}
      {pedidos.length === 0 && <p>Nenhum pedido aguardando verificação.</p>}
      <div className="lista-cartoes">
        {pedidos.map((p) => (
          <article className="cartao cartao-acao" key={p.id} aria-labelledby={`pedido-${p.id}`}>
            <h2 id={`pedido-${p.id}`}>{p.protocolo}</h2>
            <BarraProgresso passos={[
              { titulo: 'Contrato', status: p.contratos ? 'concluido' : 'aguardando' },
              { titulo: 'Verificação', status: p.contratos ? 'em_andamento' : 'aguardando' },
              { titulo: 'Decisão', status: p.ultima_decisao === 'aceita' ? 'concluido' : p.ultima_decisao === 'reprovada' ? 'pendencia' : 'aguardando' },
            ]} />
            <p>Unidade {p.unidade_identificador} · {p.condicao === 'inquilino' ? 'inquilino' : 'proprietário'}</p>
            <p>Contrato enviado: {p.contratos ?? 'nenhum ainda'}</p>
            {p.ultima_decisao && (
              <p>
                <span className={p.ultima_decisao === 'aceita' ? 'status status-ok' : 'status status-pendencia'}>{ROTULO[p.ultima_decisao]}</span>
              </p>
            )}
            <form action={verificarPosseAcao} className="formulario">
              <input type="hidden" name="id" value={p.id} />
              <label className="campo">
                Observação interna
                <input name="observacao" maxLength={500} />
              </label>
              <div className="acoes">
                <button className="btn btn-primario" type="submit" name="decisao" value="aceita">Aceitar posse</button>
              </div>
              <label className="campo">
                Motivo da reprovação
                <span className="campo-ajuda">Obrigatório para reprovar. O solicitante recebe este texto por e-mail.</span>
                <input name="motivo" maxLength={500} />
              </label>
              <div className="acoes">
                <button className="btn btn-perigo" type="submit" name="decisao" value="reprovada">Reprovar</button>
              </div>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
