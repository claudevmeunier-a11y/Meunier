import { ROTULOS_CATEGORIA, fichaDaUnidade } from '@/src/cadastro/ficha';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { CamposFicha } from '@/src/site/campos-ficha';
import { decidirFichaAcao, incluirFichaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ficha da unidade · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para a ficha das unidades.</p>;
  if (!UUID.test(id)) return <p role="alert">Unidade não encontrada.</p>;
  const { ok, erro } = await searchParams;
  const itens = await fichaDaUnidade(pool, ctx, id);

  return (
    <>
      <h1>Ficha da unidade</h1>
      <p><a href={`/admin/unidades/${id}/documentos`}>Documentos por setor</a></p>
      <p><a href="/admin/unidades">Voltar às unidades</a></p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section aria-labelledby="itens">
        <h2 id="itens">Itens</h2>
        {itens.length === 0 && <p>Nenhum item cadastrado.</p>}
        {itens.map((i) => (
          <article className="cartao" key={i.id}>
            <p>
              <strong>{ROTULOS_CATEGORIA[i.categoria]}</strong> · {Object.entries(i.dados).map(([k, v]) => `${k}: ${v}`).join(' · ')}
            </p>
            <p><small>{i.estado === 'pendente' ? 'Aguardando validação' : 'Validado'}{i.saidaSolicitadaEm ? ' · saída solicitada pelo morador' : ''}</small></p>
            {i.estado === 'pendente' && i.solicitadoPor !== ctx.usuarioId && (
              <form action={decidirFichaAcao}>
                <input type="hidden" name="unidadeId" value={id} />
                <input type="hidden" name="itemId" value={i.id} />
                <button className="botao" type="submit" name="acao" value="incluir">Validar</button>
              </form>
            )}
            {i.saidaSolicitadaEm && i.estado === 'validado' && (
              <form action={decidirFichaAcao}>
                <input type="hidden" name="unidadeId" value={id} />
                <input type="hidden" name="itemId" value={i.id} />
                <button type="submit" name="acao" value="encerrar">Validar saída</button>
              </form>
            )}
          </article>
        ))}
      </section>

      {permissoes.has('cadastro.gerenciar') && (
        <section className="cartao" aria-labelledby="novo">
          <h2 id="novo">Incluir item</h2>
          <form action={incluirFichaAcao}>
            <input type="hidden" name="unidadeId" value={id} />
            <CamposFicha />
            <button className="botao" type="submit">Incluir (validação por outra pessoa)</button>
          </form>
        </section>
      )}
    </>
  );
}
