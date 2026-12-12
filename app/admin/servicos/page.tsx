import { checklistMudanca, filaAutorizacoesMudanca, filaComunicadosSaida } from '@/src/servicos/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { pendenciasDoPedido } from '@/src/servicos/pre_requisitos';
import { BarraProgresso } from '@/src/site/barra_progresso';
import { aceitarPreRequisitoAcao, decidirMudancaAcao, decidirSaidaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Serviços online · Administração' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) return <p className="mensagem mensagem-erro" role="alert">Sua conta não tem permissão para decidir serviços online.</p>;
  const podeAprovarObras = permissoes.has('mudancas.obras');
  const { ok, erro } = await searchParams;
  const todas = await filaAutorizacoesMudanca(pool, ctx);
  const decididas = todas.filter((m) => m.estado !== 'aberta');
  const saidas = await filaComunicadosSaida(pool, ctx);
  const mudancas = await Promise.all(
    (await filaAutorizacoesMudanca(pool, ctx)).filter((m) => m.estado === 'aberta').map(async (m) => ({ ...m, lista: await checklistMudanca(pool, ctx, m.id), pre: await pendenciasDoPedido(pool, ctx, m.unidade_identificador) })),
  );

  return (
    <div className="tela-admin">
      <header className="pagina-cabecalho">
        <div className="pagina-cabecalho-texto">
          <h1>Serviços online</h1>
          <p>Fila do Setor de Obras e comunicados de saída.</p>
        </div>
      </header>
      <div className="trilha-situacao">
        <span className="trilha-situacao-icone" aria-hidden="true">{saidas.length + mudancas.length}</span>
        <div>
          <h2>{saidas.length + mudancas.length === 0 ? 'Nenhum pedido aguardando ação' : `${saidas.length + mudancas.length} pedido(s) aguardando ação`}</h2>
          <p>Siga as etapas de cada pedido: documentos, pré-requisitos e decisão.</p>
        </div>
      </div>
      {ok && <p className="mensagem mensagem-ok" role="status">{ok}</p>}
      {erro && <p className="mensagem mensagem-erro" role="alert">{erro}</p>}

      <section className="secao" aria-labelledby="saidas">
        <h2 id="saidas">Comunicados de saída aguardando validação</h2>
        {saidas.length === 0 && <p>Nenhum pedido pendente.</p>}
        <div className="lista-cartoes">
          {saidas.map((s) => (
            <article className="cartao cartao-acao" key={s.id}>
              <p><strong>{s.protocolo}</strong> · unidade {s.identificador} ({s.vinculo_tipo}) · saída em {s.data_saida}</p>
              <form className="acoes" action={decidirSaidaAcao}>
                <input type="hidden" name="id" value={s.id} />
                <button className="btn btn-primario" type="submit" name="decisao" value="validado">Validar</button>
                <label className="campo">Motivo da recusa <input name="motivo" /></label>
                <button className="btn btn-perigo" type="submit" name="decisao" value="recusado">Recusar</button>
              </form>
            </article>
          ))}
        </div>
      </section>

      <section className="secao" aria-labelledby="decididas">
        <h2 id="decididas">Decisões emitidas</h2>
        {decididas.length === 0 && <p>Nenhuma decisão emitida.</p>}
        <div className="lista-cartoes">
          {decididas.map((m) => (
            <article className="cartao" key={m.id}>
              <p>
                <strong>{m.protocolo}</strong> · {m.nome}{' '}
                <span className={m.estado === 'aprovada' ? 'status status-ok' : 'status status-pendencia'}>
                  {m.estado === 'aprovada' ? 'Aprovada' : 'Recusada'}
                </span>
              </p>
              <p><a href={`/admin/servicos/mudanca/${m.id}/decisao/pdf`}>Baixar decisão (PDF)</a></p>
            </article>
          ))}
        </div>
      </section>

      <section className="secao" aria-labelledby="mudancas">
        <h2 id="mudancas">Autorizações de mudança em aberto</h2>
        {mudancas.length === 0 && <p>Nenhum pedido em aberto.</p>}
        <div className="lista-cartoes">
          {mudancas.map((m) => (
            <article className="cartao cartao-acao" key={m.id}>
              <p><strong>{m.protocolo}</strong> · {m.nome} · unidade {m.unidade_identificador} · mudança em {m.data_prevista}</p>
              <p><small>Contato: {m.email}{m.cpf_final ? ` · CPF ***.***.***-${m.cpf_final}` : ''}</small></p>
              <p>
                {!m.email_verificado && <span className="status status-andamento">Aguardando o código enviado ao e-mail</span>}
                {m.email_verificado && <span className="status status-ok">E-mail confirmado · documentos liberados</span>}
              </p>
              <BarraProgresso passos={[
                { titulo: 'Documentos', status: m.lista.identidade && (m.lista.condicao === 'inquilino' ? m.lista.contratoAluguel : m.lista.condicao === 'proprietario' ? m.lista.contratoCompraVenda : false) ? 'concluido' : 'em_andamento' },
                { titulo: 'Pré-requisitos', status: m.pre.unidadeId !== null && m.pre.pendentes.length === 0 ? 'concluido' : 'em_andamento' },
                { titulo: 'Decisão do Setor', status: podeAprovarObras ? 'em_andamento' : 'aguardando' },
                { titulo: 'Autorização', status: 'aguardando' },
              ]} />
              <h3>1. Documentos recebidos</h3>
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

              <h3>2. Pré-requisitos da unidade</h3>
              {m.pre.unidadeId === null && <p><small>Unidade {m.unidade_identificador} não cadastrada. Cadastre a unidade para aceitar os pré-requisitos.</small></p>}
              {m.pre.unidadeId !== null && m.pre.pendentes.length === 0 && <p><small>Todos os pré-requisitos aceitos.</small></p>}
              {m.pre.unidadeId !== null && m.pre.pendentes.map((p) => (
                p.codigo === 'sentinel' && !permissoes.has('cadastro.gerenciar') ? (
                  <p key={p.codigo}><small>{p.rotulo}: aguardando a administração.</small></p>
                ) : (
                  <form key={p.codigo} className="acoes" action={aceitarPreRequisitoAcao}>
                    <input type="hidden" name="unidadeId" value={m.pre.unidadeId ?? ''} />
                    <input type="hidden" name="item" value={p.codigo} />
                    <label className="campo">{p.rotulo} · data de realização <input type="date" name="realizadoEm" required /></label>
                    <button className="btn btn-secundario" type="submit">Aceitar</button>
                  </form>
                )
              ))}

              <h3>3. Decisão</h3>
              <p><a href={`/admin/servicos/mudanca/${m.id}/pdf`}>Baixar protocolo (PDF)</a></p>
              <form className="acoes" action={decidirMudancaAcao}>
                <input type="hidden" name="id" value={m.id} />
                {podeAprovarObras ? (
                  <button className="btn btn-primario" type="submit" name="decisao" value="aprovada">Aprovar (Setor de Obras)</button>
                ) : (
                  <small>Aguardando aprovação digital do Setor de Obras.</small>
                )}
                <label className="campo">Motivo da recusa <input name="motivo" /></label>
                <button className="btn btn-perigo" type="submit" name="decisao" value="recusada">Recusar</button>
              </form>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
