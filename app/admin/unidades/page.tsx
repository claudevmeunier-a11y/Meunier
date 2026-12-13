import { listarUnidadesAdmin, ROTULO_VINCULO, TIPOS_VINCULO } from '@/src/cadastro/servico';
import { resumoMoradores } from '@/src/cadastro/ficha';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { abrirUnidadeAcao, criarUnidadeAcao, encerrarAcao, vincularAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Unidades · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) {
    return <p role="alert">Sua conta não tem permissão para gerenciar unidades.</p>;
  }
  const { ok, erro } = await searchParams;
  const unidades = await listarUnidadesAdmin(pool, ctx);
  const resumo = await resumoMoradores(pool, ctx);

  return (
    <>
      <h1>Unidades e moradores</h1>
      <p><a href="/admin/unidades/importar">Importar unidades por CSV</a></p>
      <section className="cartao" aria-labelledby="estatisticas">
        <h2 id="estatisticas">Moradores no condomínio</h2>
        {resumo.total === 0 ? (
          <p>Nenhum morador validado em ocupação aberta.</p>
        ) : (
          <ul>
            <li>Total de moradores: {resumo.total}</li>
            <li>Idade média: {resumo.idadeMedia} anos</li>
            <li>Homens: {resumo.homens} · Mulheres: {resumo.mulheres} · Outros ou não informado: {resumo.outrosOuNaoInformado}</li>
            <li>Crianças (menores de 12 anos): {resumo.criancas}</li>
          </ul>
        )}
      </section>

      <section className="cartao" aria-labelledby="abrir">
        <h2 id="abrir">Abrir unidade</h2>
        <form action={abrirUnidadeAcao}>
          <p>
            <label>Selecione a unidade<br />
              <select name="unidadeId" required defaultValue="">
                <option value="" disabled>Escolha uma unidade</option>
                {[...unidades]
                  .sort((a, b) => a.unidade.identificador.localeCompare(b.unidade.identificador, 'pt-BR', { numeric: true, sensitivity: 'base' }))
                  .map((x) => (
                  <option key={x.unidade.id} value={x.unidade.id}>
                    Unidade {x.unidade.identificador}
                  </option>
                ))}
              </select>
            </label>
          </p>
          <button className="botao" type="submit">Abrir ficha</button>
        </form>
      </section>

      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section className="cartao" aria-labelledby="nova">
        <h2 id="nova">Nova unidade</h2>
        <form action={criarUnidadeAcao}>
          <p><label>Unidade (quadra e lote, permanente e único)<br /><input name="identificador" required maxLength={40} /></label></p>
          <p><label>Número<br /><input name="numero" maxLength={20} /></label></p>
          <p><label>Logradouro<br /><input name="logradouro" maxLength={200} /></label></p>
          <p><label>CEP<br /><input name="cep" maxLength={9} placeholder="00000-000" /></label></p>
          <button className="botao" type="submit">Cadastrar unidade</button>
        </form>
      </section>

      <section aria-labelledby="lista">
        <h2 id="lista">Unidades cadastradas</h2>
        {unidades.length === 0 && <p>Nenhuma unidade cadastrada.</p>}
        {unidades.map((x) => (
          <article className="cartao" key={x.unidade.id}>
            <h3>{x.unidade.identificador} · <a href={`/admin/unidades/${x.unidade.id}`}>Ficha</a></h3>
            <p>{x.unidade.tipo}{x.unidade.agrupamento ? ` · ${x.unidade.agrupamento}` : ''}{x.unidade.numero ? ` · nº ${x.unidade.numero}` : ''}</p>
            <ul>
              {x.vinculos.length === 0 && <li>Sem vínculos ativos.</li>}
              {x.vinculos.map((v) => (
                <li key={v.vinculoId}>
                  {v.email} ({ROTULO_VINCULO[v.tipo as keyof typeof ROTULO_VINCULO] ?? v.tipo})
                  <form action={encerrarAcao} style={{ display: 'inline' }}>
                    <input type="hidden" name="vinculoId" value={v.vinculoId} />
                    {' '}<button type="submit">Encerrar vínculo</button>
                  </form>
                </li>
              ))}
            </ul>
            <form action={vincularAcao}>
              <input type="hidden" name="unidadeId" value={x.unidade.id} />
              <label>E-mail da pessoa <input name="email" type="email" required /></label>{' '}
              <select name="tipo" defaultValue="morador">
                {TIPOS_VINCULO.map((t) => <option key={t} value={t}>{ROTULO_VINCULO[t]}</option>)}
              </select>{' '}
              <button type="submit">Vincular</button>
            </form>
          </article>
        ))}
      </section>
    </>
  );
}
