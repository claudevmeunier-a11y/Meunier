import { pedidosParaVerificarPosse } from '@/src/servicos/posse';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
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
    <>
      <h1>Documento de posse e de aluguel</h1>
      <p>Confira o contrato enviado e registre a verificação. A aprovação da mudança continua com o Setor de Obras.</p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}
      {pedidos.length === 0 && <p>Nenhum pedido aguardando verificação.</p>}
      {pedidos.map((p) => (
        <article className="cartao" key={p.id}>
          <p>
            <strong>{p.protocolo}</strong> · unidade {p.unidade_identificador} · {p.condicao === 'inquilino' ? 'inquilino' : 'proprietário'}
          </p>
          <p>Contrato enviado: {p.contratos ?? 'nenhum ainda'}</p>
          {p.ultima_decisao && <p>Última verificação: {ROTULO[p.ultima_decisao]}</p>}
          <form action={verificarPosseAcao}>
            <input type="hidden" name="id" value={p.id} />
            <label>Observação interna <input name="observacao" maxLength={500} /></label>{' '}
            <button className="btn btn-primario" type="submit" name="decisao" value="aceita">Aceitar posse</button>
            <div>
              <label>Motivo da reprovação <input name="motivo" maxLength={500} /></label>{' '}
              <button className="btn btn-perigo" type="submit" name="decisao" value="reprovada">Reprovar</button>
            </div>
          </form>
        </article>
      ))}
    </>
  );
}
