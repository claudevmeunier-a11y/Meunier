import { dadosMoradoresDaUnidade, fichaDaUnidade, idadeEm, ROTULOS_CATEGORIA } from '@/src/cadastro/ficha';
import { historicoDaUnidade, obterUnidade } from '@/src/cadastro/historico_unidade';
import { ciclosDaUnidade } from '@/src/cadastro/ficha';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { CamposFicha } from '@/src/site/campos-ficha';
import { atualizarUnidadeAcao, decidirFichaAcao, incluirFichaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ficha da unidade · Administração' };

const UUID = /^[0-9a-f-]{36}$/i;
const ROTULO_CAMPO: Record<string, string> = {
  tipo: 'Tipo', agrupamento: 'Quadra', numero: 'Número', logradouro: 'Rua', cep: 'CEP',
  empreendimento: 'Empreendimento', situacao: 'Situação',
};
const data = (d: Date | string) => new Date(d).toLocaleString('pt-BR');

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  if (!UUID.test(id)) return <p role="alert">Unidade não encontrada.</p>;
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('cadastro.gerenciar')) return <p role="alert">Sua conta não tem permissão para a ficha das unidades.</p>;
  const { ok, erro } = await searchParams;
  const unidade = await obterUnidade(pool, ctx, id);
  if (!unidade) return <p role="alert">Unidade não encontrada.</p>;
  const itens = await fichaDaUnidade(pool, ctx, id);
  const dadosMoradores = await dadosMoradoresDaUnidade(pool, ctx, id);
  const rotuloSexo: Record<string, string> = { masculino: 'masculino', feminino: 'feminino', outro: 'outro', nao_informado: 'prefere não informar' };
  const historico = await historicoDaUnidade(pool, ctx, id);
  const ciclos = await ciclosDaUnidade(pool, ctx, id);

  return (
    <>
      <h1>Unidade {unidade.identificador}</h1>
      <p>
        <a href="/admin/unidades">Voltar às unidades</a> · <a href={`/admin/unidades/${id}/documentos`}>Documentos por setor</a>
      </p>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section aria-labelledby="dados">
        <h2 id="dados">Dados da unidade</h2>
        <form action={atualizarUnidadeAcao} className="cartao">
          <input type="hidden" name="unidadeId" value={id} />
          <p>Unidade (fixa, quadra e lote): <strong>{unidade.identificador}</strong></p>
          <p><label>Número<br /><input name="numero" defaultValue={unidade.numero ?? ''} maxLength={20} /></label></p>
          <p><label>Rua<br /><input name="logradouro" defaultValue={unidade.logradouro ?? ''} maxLength={200} /></label></p>
          <p><label>CEP<br /><input name="cep" defaultValue={unidade.cep ?? ''} maxLength={9} placeholder="00000-000" /></label></p>
          <p><label>Empreendimento<br /><input name="empreendimento" defaultValue={unidade.empreendimento ?? ''} maxLength={100} /></label></p>
          <p><label>Situação<br /><input name="situacao" defaultValue={unidade.situacao ?? ''} maxLength={60} /></label></p>
          <button className="botao" type="submit">Salvar alterações</button>
          <p><small>Cada campo alterado fica registrado no histórico abaixo, com o valor anterior e o novo.</small></p>
        </form>
      </section>

      <section aria-labelledby="vinculos">
        <h2 id="vinculos">Moradores e vínculos</h2>
        {historico.vinculos.length === 0 && <p>Nenhum vínculo registrado.</p>}
        <ul>
          {historico.vinculos.map((v, i) => (
            <li key={i}>
              {v.nome} ({v.email}) · {v.tipo} · desde {new Date(v.inicio).toLocaleDateString('pt-BR')}
              {v.fim ? ` até ${new Date(v.fim).toLocaleDateString('pt-BR')} (encerrado)` : ' · ativo'}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ficha">
        <h2 id="ficha">Ficha da unidade</h2>
        {itens.length === 0 && <p>Nenhum item cadastrado.</p>}
        {itens.map((i) => (
          <article className="cartao" key={i.id}>
            <p>
              <strong>{ROTULOS_CATEGORIA[i.categoria]}</strong> · {Object.entries(i.dados).map(([k, v]) => `${k}: ${v}`).join(' · ')}
            </p>
            {dadosMoradores[i.id] && (
              <p>
                Documento: {dadosMoradores[i.id].cpfMascarado} · nascimento {new Date(`${dadosMoradores[i.id].nascimento}T00:00:00`).toLocaleDateString('pt-BR')} ({idadeEm(dadosMoradores[i.id].nascimento)} anos) · {rotuloSexo[dadosMoradores[i.id].sexo]}
              </p>
            )}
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
        <form action={incluirFichaAcao} className="cartao">
          <input type="hidden" name="unidadeId" value={id} />
          <h3>Incluir item na ficha</h3>
          <CamposFicha />
          <button className="botao" type="submit">Incluir (validação por outra pessoa)</button>
        </form>
      </section>

      <section aria-labelledby="ciclos">
        <h2 id="ciclos">Ciclos de ocupação</h2>
        {ciclos.length === 0 && <p>Nenhuma ocupação registrada.</p>}
        {ciclos.map((c) => (
          <article className="cartao" key={c.id}>
            <p>
              <strong>{c.encerradoEm ? 'Encerrado' : 'Em aberto'}</strong> · entrada em {data(c.abertoEm)}
              {c.encerradoEm ? ` · saída em ${data(c.encerradoEm)}` : ''}
            </p>
            <ul>
              {c.itens.map((i) => (
                <li key={i.id}>
                  {ROTULOS_CATEGORIA[i.categoria]}: {i.dados.nome}{i.dados.telefone ? ` · ${i.dados.telefone}` : ''}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section aria-labelledby="historico">
        <h2 id="historico">Histórico de alterações</h2>
        {historico.alteracoes.length === 0 && <p>Nenhuma alteração de dados registrada.</p>}
        <ul>
          {historico.alteracoes.map((h, i) => (
            <li key={i}>
              {data(h.alterado_em)} · {h.por} · {ROTULO_CAMPO[h.campo] ?? h.campo}: “{h.valor_anterior ?? '—'}” → “{h.valor_novo ?? '—'}”
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
