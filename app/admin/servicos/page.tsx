import { checklistMudanca, filaAutorizacoesMudanca, filaComunicadosSaida } from '@/src/servicos/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { pendenciasDoPedido } from '@/src/servicos/pre_requisitos';
import { BarraProgresso } from '@/src/site/barra_progresso';
import { aceitarPreRequisitoAcao, decidirMudancaAcao, decidirSaidaAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Serviços online · Administração' };

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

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
  const pendentes = saidas.length + mudancas.length;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Serviços online</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0 5 5L12 20l-5-5 7.7-8.7Z" /><path d="M4 20l3-3" /></svg>
      </div>

      <section className="perfis-bloco" aria-label="Situação da fila">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M12 8v4l3 2" /><circle cx="12" cy="12" r="9" /></svg>
          <span>{pendentes === 0 ? 'Nenhum pedido aguardando ação' : `${pendentes} pedido(s) aguardando ação`}</span>
        </header>
        <div className="perfis-conteudo">
          <p>Siga as etapas de cada pedido: documentos, pré-requisitos e decisão.</p>
          {ok && <p role="status" className="perfis-aviso">{ok}</p>}
          {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="saidas">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /></svg>
          <span id="saidas">Comunicados de saída aguardando validação</span>
        </header>
        {saidas.length === 0 && <p className="perfis-vazio">Nenhum pedido pendente.</p>}
        <ul className="perfis-lista">
          {saidas.map((s) => (
            <li key={s.id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{s.protocolo}</span>
                <span className="perfis-papel">Unidade {s.identificador} ({s.vinculo_tipo}) · saída em {s.data_saida} · <a href={`/admin/servicos/saida/${s.id}`}>Ver detalhe e histórico</a></span>
              </div>
              <form className="perfis-conteudo" action={decidirSaidaAcao}>
                <input type="hidden" name="id" value={s.id} />
                <button className="botao" type="submit" name="decisao" value="validado">Validar</button>
                <label>Motivo da recusa <input name="motivo" /></label>{' '}
                <button className="botao botao-perigo" type="submit" name="decisao" value="recusado">Recusar</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="decididas">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M20 6 9 17l-5-5" /></svg>
          <span id="decididas">Decisões emitidas</span>
        </header>
        {decididas.length === 0 && <p className="perfis-vazio">Nenhuma decisão emitida.</p>}
        <ul className="perfis-lista">
          {decididas.map((m) => (
            <li key={m.id} className="perfis-linha">
              <div className="perfis-dados">
                <span className="perfis-nome">{m.protocolo} · {m.nome}</span>
                <span className={m.estado === 'aprovada' ? 'status status-ok' : 'status status-pendencia'}>
                  {m.estado === 'aprovada' ? 'Aprovada' : 'Recusada'}
                </span>
                <BotaoVisualizarDocumento className="dv-link" doc={{ url: `/admin/servicos/mudanca/${m.id}/decisao/pdf?modo=visualizar`, urlDownload: `/admin/servicos/mudanca/${m.id}/decisao/pdf`, nome: `Decisão · ${m.protocolo}`, categoria: 'Autorização de mudança', situacao: m.estado === 'aprovada' ? 'Aprovada' : 'Recusada', permitirImpressao: true }}>Ver decisão (PDF)</BotaoVisualizarDocumento>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="perfis-bloco" aria-labelledby="mudancas">
        <header className="perfis-faixa">
          <svg {...ICONE}><path d="M3 21V8l9-5 9 5v13" /></svg>
          <span id="mudancas">Autorizações de mudança em aberto</span>
        </header>
        {mudancas.length === 0 && <p className="perfis-vazio">Nenhum pedido em aberto.</p>}
        <ul className="perfis-lista">
          {mudancas.map((m) => (
            <li key={m.id} className="perfis-linha perfis-linha-coluna">
              <div className="perfis-dados">
                <span className="perfis-nome">{m.protocolo} · {m.nome} · unidade {m.unidade_identificador}</span>
                <span className="perfis-papel">Mudança em {m.data_prevista} · <a href={`/admin/servicos/mudanca/${m.id}`}>Ver detalhe e histórico</a></span>
                <span className="perfis-data">Contato: {m.email}{m.cpf_final ? ` · CPF ***.***.***-${m.cpf_final}` : ''}</span>
              </div>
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
                  <form key={p.codigo} className="perfis-conteudo" action={aceitarPreRequisitoAcao}>
                    <input type="hidden" name="unidadeId" value={m.pre.unidadeId ?? ''} />
                    <input type="hidden" name="item" value={p.codigo} />
                    <label>{p.rotulo} · data de realização <input type="date" name="realizadoEm" required /></label>{' '}
                    <button className="botao" type="submit">Aceitar</button>
                  </form>
                )
              ))}

              <h3>3. Decisão</h3>
              <p><BotaoVisualizarDocumento className="dv-link" doc={{ url: `/admin/servicos/mudanca/${m.id}/pdf?modo=visualizar`, urlDownload: `/admin/servicos/mudanca/${m.id}/pdf`, nome: `Protocolo · ${m.protocolo}`, categoria: 'Autorização de mudança', permitirImpressao: true }}>Ver protocolo (PDF)</BotaoVisualizarDocumento></p>
              <form className="perfis-conteudo" action={decidirMudancaAcao}>
                <input type="hidden" name="id" value={m.id} />
                {podeAprovarObras ? (
                  <button className="botao" type="submit" name="decisao" value="aprovada">Aprovar (Setor de Obras)</button>
                ) : (
                  <small>Aguardando aprovação digital do Setor de Obras.</small>
                )}
                <label>Motivo da recusa <input name="motivo" /></label>{' '}
                <button className="botao botao-perigo" type="submit" name="decisao" value="recusada">Recusar</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
