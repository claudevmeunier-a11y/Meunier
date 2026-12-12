import { checklistMudanca, filaAutorizacoesMudanca, filaComunicadosSaida } from '@/src/servicos/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { pendenciasDoPedido } from '@/src/servicos/pre_requisitos';
import { aceitarPreRequisitoAcao, decidirMudancaAcao, decidirSaidaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Serviços online · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) return <p role="alert">Sua conta não tem permissão para decidir serviços online.</p>;
  const podeAprovarObras = permissoes.has('mudancas.obras');
  const { ok, erro } = await searchParams;
  const todas = await filaAutorizacoesMudanca(pool, ctx);
  const decididas = todas.filter((m) => m.estado !== 'aberta');
  const saidas = await filaComunicadosSaida(pool, ctx);
  const mudancas = await Promise.all(
    (await filaAutorizacoesMudanca(pool, ctx)).filter((m) => m.estado === 'aberta').map(async (m) => ({ ...m, lista: await checklistMudanca(pool, ctx, m.id), pre: await pendenciasDoPedido(pool, ctx, m.unidade_identificador) })),
  );

  return (
    <>
      <h1>Serviços online</h1>
      {ok && <p role="status">{ok}</p>}
      {erro && <p role="alert">{erro}</p>}

      <section aria-labelledby="saidas">
        <h2 id="saidas">Comunicados de saída aguardando validação</h2>
        {saidas.length === 0 && <p>Nenhum pedido pendente.</p>}
        {saidas.map((s) => (
          <article className="cartao" key={s.id}>
            <p><strong>{s.protocolo}</strong> · unidade {s.identificador} ({s.vinculo_tipo}) · saída em {s.data_saida}</p>
            <form action={decidirSaidaAcao}>
              <input type="hidden" name="id" value={s.id} />
              <button className="botao" type="submit" name="decisao" value="validado">Validar</button>{' '}
              <label>Motivo da recusa <input name="motivo" /></label>{' '}
              <button type="submit" name="decisao" value="recusado">Recusar</button>
            </form>
          </article>
        ))}
      </section>

      <section aria-labelledby="decididas">
        <h2 id="decididas">Decisões emitidas</h2>
        {decididas.length === 0 && <p>Nenhuma decisão emitida.</p>}
        {decididas.map((m) => (
          <article className="cartao" key={m.id}>
            <p><strong>{m.protocolo}</strong> · {m.nome} · {m.estado === 'aprovada' ? 'Aprovada' : 'Recusada'}</p>
            <p><a href={`/admin/servicos/mudanca/${m.id}/decisao/pdf`}>Baixar decisão (PDF)</a></p>
          </article>
        ))}
      </section>

      <section aria-labelledby="mudancas">
        <h2 id="mudancas">Autorizações de mudança em aberto</h2>
        {mudancas.length === 0 && <p>Nenhum pedido em aberto.</p>}
        {mudancas.map((m) => (
          <article className="cartao" key={m.id}>
            <p><strong>{m.protocolo}</strong> · {m.nome} · unidade {m.unidade_identificador} · mudança em {m.data_prevista}</p>
            <p><small>Contato: {m.email}{m.cpf_final ? ` · CPF ***.***.***-${m.cpf_final}` : ''}</small></p>
            <p>
              {!m.email_verificado && <strong>Aguardando o código enviado ao e-mail.</strong>}
              {m.email_verificado && <strong>E-mail confirmado. Documentos liberados.</strong>}
            </p>
            <ul>
              <li>Documento de identidade: {m.lista.identidade ? 'anexado' : 'falta'}</li>
              <li>Condição: {m.lista.condicao === 'inquilino' ? 'inquilino' : m.lista.condicao === 'proprietario' ? 'proprietário' : 'não informada'}</li>
              <li>
                {m.lista.condicao === 'inquilino' ? 'Contrato de aluguel' : m.lista.condicao === 'proprietario' ? 'Contrato de compra e venda' : 'Contrato'}:{' '}
                {(m.lista.condicao === 'inquilino' ? m.lista.contratoAluguel : m.lista.condicao === 'proprietario' ? m.lista.contratoCompraVenda : false) ? 'anexado' : 'falta'}
              </li>
              <li>Ficha cadastral: {m.lista.fichaCadastral ? 'anexada' : 'não anexada'}</li>
              <li>Saída anterior validada: {m.lista.saidaAnteriorValidada ? 'sim' : 'não'}</li>
            </ul>
            <h4>Pré-requisitos da unidade</h4>
            {m.pre.unidadeId === null && <p><small>Unidade {m.unidade_identificador} não cadastrada. Cadastre a unidade para aceitar os pré-requisitos.</small></p>}
            {m.pre.unidadeId !== null && m.pre.pendentes.length === 0 && <p><small>Todos os pré-requisitos aceitos.</small></p>}
            {m.pre.unidadeId !== null && m.pre.pendentes.map((p) => (
              <form key={p.codigo} action={aceitarPreRequisitoAcao} style={{ marginBottom: '0.5rem' }}>
                <input type="hidden" name="unidadeId" value={m.pre.unidadeId ?? ''} />
                <input type="hidden" name="item" value={p.codigo} />
                <label>{p.rotulo} · data de realização <input type="date" name="realizadoEm" required /></label>{' '}
                <button className="botao" type="submit">Aceitar</button>
              </form>
            ))}
            <p><a href={`/admin/servicos/mudanca/${m.id}/pdf`}>Baixar protocolo (PDF)</a></p>
            <form action={decidirMudancaAcao}>
              <input type="hidden" name="id" value={m.id} />
              {podeAprovarObras ? (
                <button className="botao" type="submit" name="decisao" value="aprovada">Aprovar (Setor de Obras)</button>
              ) : (
                <p><small>Aguardando aprovação digital do Setor de Obras.</small></p>
              )}{' '}
              <label>Motivo da recusa <input name="motivo" /></label>{' '}
              <button type="submit" name="decisao" value="recusada">Recusar</button>
            </form>
          </article>
        ))}
      </section>
    </>
  );
}
