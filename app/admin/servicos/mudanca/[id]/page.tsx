import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { colaboradoresAtendimento, detalheMudanca, pareceresDoPedido, rotuloDocumento, SETORES } from '@/src/painel/processo';
import { situacaoPrazo } from '@/src/painel/administrativo';
import { dataCurta, hojeSaoPaulo } from '@/src/painel/datas';
import { decidirMudancaAcao } from '../../acoes';
import { complementacaoAcao, encaminharAcao, observacaoAcao, parecerAcao, resolverPendenciaAcao, responsavelAcao } from './acoes';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Detalhe da solicitação · Administração · Golden Park Ecolazer Residence' };

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
const ESTADO = { aberta: 'Em andamento', aprovada: 'Aprovada', recusada: 'Recusada' } as const;
const ETAPA = {
  concluido: { rotulo: 'Concluída', classe: 'status-ok' },
  em_andamento: { rotulo: 'Em andamento', classe: 'status-andamento' },
  aguardando: { rotulo: 'Aguardando', classe: 'status-inicio' },
  pendencia: { rotulo: 'Pendência', classe: 'status-pendencia' },
} as const;
const SELO_PRAZO = { vencido: 'Vencido', hoje: 'Vence hoje', amanha: 'Vence amanhã', futuro: '', sem_prazo: 'Sem prazo' } as const;

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) {
    return <><p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para analisar solicitações.</p></>;
  }
  const d = await detalheMudanca(obterPool(), ctx, id);
  if (!d) notFound();
  const aberta = d.estado === 'aberta';
  const colaboradores = aberta ? await colaboradoresAtendimento(obterPool(), ctx) : [];
  const { setorAtual, pareceres } = await pareceresDoPedido(obterPool(), ctx, d.id);
  const sit = situacaoPrazo(d.prazo, hojeSaoPaulo());

  return (
    <>
      <p className="processo-voltar"><Link href="/admin/painel">‹ Voltar ao painel</Link></p>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Autorização de mudança</h1>
          <p className="painel-data">Protocolo {d.protocolo} · Unidade {d.unidade}</p>
        </div>
        <span className={`status ${d.estado === 'aprovada' ? 'status-ok' : d.estado === 'recusada' ? 'status-pendencia' : 'status-andamento'}`}>{ESTADO[d.estado]}</span>
      </div>
      {ok && <p className="perfis-aviso" role="status">{ok}</p>}
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}

      <div className="painel-conteudo">
        <div className="processo-coluna">
          <section className="painel-cartao" aria-labelledby="dados">
            <header className="painel-faixa"><h2 id="dados">Dados do pedido</h2></header>
            <dl className="processo-dados">
              <div><dt>Solicitante</dt><dd>{d.solicitante.nome}</dd></div>
              <div><dt>E-mail</dt><dd>{d.solicitante.email}</dd></div>
              {d.solicitante.telefone && <div><dt>Telefone</dt><dd>{d.solicitante.telefone}</dd></div>}
              {d.solicitante.cpfFinal && <div><dt>CPF</dt><dd>***.***.***-{d.solicitante.cpfFinal}</dd></div>}
              <div><dt>Unidade</dt><dd>{d.unidade}</dd></div>
              <div><dt>Mudança prevista</dt><dd>{dataCurta(d.dataPrevista)}</dd></div>
              <div><dt>Origem</dt><dd>{d.origem.tipo === 'administracao' ? `Administração${d.origem.abertoPor ? ` (${d.origem.abertoPor})` : ''}` : 'Portal / site'}</dd></div>
              <div><dt>Aberto em</dt><dd>{quando(d.abertaEm)}</dd></div>
              <div><dt>Prazo</dt><dd>{sit === 'futuro' ? dataCurta(d.prazo!) : <span className={`painel-selo painel-selo-${sit}`}>{SELO_PRAZO[sit]}{d.prazo && sit !== 'sem_prazo' ? ` (${dataCurta(d.prazo)})` : ''}</span>}</dd></div>
              <div><dt>Colaborador responsável</dt><dd>{d.responsavel ? `${d.responsavel.nome} (desde ${quando(d.responsavel.desde)})` : 'Sem responsável'}</dd></div>
              <div><dt>Setor responsável</dt><dd>{SETORES[setorAtual]}</dd></div>
              <div><dt>Etapa atual</dt><dd>{d.etapaAtual}. {d.acompanhamento.etapas[d.etapaAtual - 1]?.titulo}</dd></div>
              {d.motivoRecusa && <div><dt>Motivo da recusa</dt><dd>{d.motivoRecusa}</dd></div>}
            </dl>
          </section>

          <section className="painel-cartao" aria-labelledby="docs">
            <header className="painel-faixa"><h2 id="docs">Documentos enviados</h2></header>
            {d.documentos.length === 0 ? <p className="perfis-vazio">Nenhum documento enviado.</p> : (
              <ul className="processo-lista">
                {d.documentos.map((doc, i) => (
                  <li key={i}><strong>{rotuloDocumento(doc.tipo)}</strong><small>{doc.nome} · {Math.max(1, Math.round(doc.tamanho / 1024))} KB · {quando(doc.enviadoEm)}</small><span className="status status-andamento">Anexado, aguardando conferência</span></li>
                ))}
              </ul>
            )}
          </section>

          <section className="painel-cartao" aria-labelledby="hist">
            <header className="painel-faixa"><h2 id="hist">Histórico de movimentações</h2></header>
            <ol className="processo-lista">
              {d.historico.map((h, i) => (
                <li key={i}>
                  <strong>{h.acao}</strong>
                  <small>{quando(h.em)}{h.responsavel ? ` · ${h.responsavel}` : ''}</small>
                  {h.observacaoPublica && <p>Para o solicitante: {h.observacaoPublica}</p>}
                  {h.observacaoInterna && <p className="processo-interna">Interna: {h.observacaoInterna}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="processo-coluna">
          <section className="painel-cartao" aria-labelledby="etapas">
            <header className="painel-faixa"><h2 id="etapas">Etapas do processo</h2></header>
            <ol className="processo-etapas">
              {d.acompanhamento.etapas.map((e, i) => (
                <li key={i} aria-current={i + 1 === d.etapaAtual && aberta ? 'step' : undefined}>
                  <span className="processo-etapa-num">{i + 1}</span>
                  <span>{e.titulo}</span>
                  <span className={`status ${ETAPA[e.status].classe}`}>{ETAPA[e.status].rotulo}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="painel-cartao" aria-labelledby="setores">
            <header className="painel-faixa"><h2 id="setores">Setores</h2></header>
            <ol className="processo-etapas">
              {(Object.keys(SETORES) as (keyof typeof SETORES)[]).map((s, i) => {
                const ultimo = [...pareceres].reverse().find((p) => p.setor === s);
                return (
                  <li key={s} aria-current={aberta && s === setorAtual ? 'step' : undefined}>
                    <span className="processo-etapa-num">{i + 1}</span>
                    <span>{SETORES[s]}{aberta && s === setorAtual ? ' (atual)' : ''}</span>
                    <span className={`status ${!ultimo ? 'status-inicio' : ultimo.resultado === 'conferido' ? 'status-ok' : 'status-pendencia'}`}>{!ultimo ? 'Sem parecer' : ultimo.resultado === 'conferido' ? 'Conferido' : 'Pendência'}</span>
                  </li>
                );
              })}
            </ol>
            {pareceres.length > 0 && (
              <ul className="processo-lista">
                {pareceres.map((p, i) => (
                  <li key={i}><strong>{SETORES[p.setor]}: {p.resultado === 'conferido' ? 'conferido' : 'pendência'}</strong><small>{quando(p.em)} · {p.por}</small>{p.observacao && <p>{p.observacao}</p>}</li>
                ))}
              </ul>
            )}
            {aberta && (
              <form action={parecerAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <fieldset className="nsa-pessoas">
                  <legend>Parecer da {SETORES[setorAtual]} *</legend>
                  <label><input type="radio" name="resultado" value="conferido" required /> Conferido</label>
                  <label><input type="radio" name="resultado" value="pendencia" /> Pendência encontrada</label>
                </fieldset>
                <label htmlFor="parecer-obs">Observação interna (obrigatória em caso de pendência)</label>
                <textarea id="parecer-obs" name="observacao" maxLength={1000} rows={2} />
                <button type="submit" className="botao">Registrar parecer</button>
                <small>Para pedir algo ao morador, use “Solicitar complementação”.</small>
              </form>
            )}
            {aberta && setorAtual !== 'obras' && (
              <form action={encaminharAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <button type="submit" className="botao botao-secundario-contorno">Encaminhar para {SETORES[setorAtual === 'administradora' ? 'administracao' : 'obras']}</button>
              </form>
            )}
            {aberta && setorAtual === 'obras' && <p className="perfis-conteudo"><small>O pedido está no Setor de Obras, que dá a decisão final.</small></p>}
          </section>

          {aberta && (
            <section className="painel-cartao" aria-labelledby="atend">
              <header className="painel-faixa"><h2 id="atend">Atendimento</h2></header>
              <div className="perfis-conteudo processo-form">
                <p>{d.responsavel ? <>Responsável: <strong>{d.responsavel.id === ctx.usuarioId ? 'você' : d.responsavel.nome}</strong></> : 'Ninguém assumiu este atendimento ainda.'}</p>
                {!d.responsavel && (
                  <form action={responsavelAcao}>
                    <input type="hidden" name="id" value={d.id} /><input type="hidden" name="modo" value="assumir" />
                    <button type="submit" className="botao">Assumir atendimento</button>
                  </form>
                )}
                <form action={responsavelAcao} className="processo-form">
                  <input type="hidden" name="id" value={d.id} /><input type="hidden" name="modo" value="atribuir" />
                  <label htmlFor="usuarioId">Atribuir a</label>
                  <select id="usuarioId" name="usuarioId" required defaultValue="">
                    <option value="" disabled>Escolha a pessoa</option>
                    {colaboradores.filter((c) => c.id !== d.responsavel?.id).map((c) => <option key={c.id} value={c.id}>{c.nome}{c.id === ctx.usuarioId ? ' (você)' : ''}</option>)}
                  </select>
                  <button type="submit" className="botao botao-secundario-contorno">Atribuir responsável</button>
                </form>
              </div>
            </section>
          )}

          <section className="painel-cartao" aria-labelledby="pend">
            <header className="painel-faixa"><h2 id="pend">Complementações</h2></header>
            {d.pendencias.length === 0 && <p className="perfis-vazio">Nenhuma complementação solicitada.</p>}
            <ul className="processo-lista">
              {d.pendencias.map((p) => (
                <li key={p.id}>
                  <strong>{p.descricao}</strong>
                  <small>Solicitada em {quando(p.criadaEm)}{p.resolvidaEm ? ` · resolvida em ${quando(p.resolvidaEm)}` : ''}</small>
                  {p.resolvidaEm ? <span className="status status-ok">Resolvida</span> : (
                    <form action={resolverPendenciaAcao}>
                      <input type="hidden" name="id" value={d.id} /><input type="hidden" name="pendenciaId" value={p.id} />
                      {aberta && <button type="submit" className="botao">Marcar como resolvida</button>}
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {aberta && (
              <form action={complementacaoAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <label htmlFor="descricao">Solicitar complementação ao morador *</label>
                <textarea id="descricao" name="descricao" required minLength={5} maxLength={1000} rows={3} placeholder="Ex.: enviar o contrato de aluguel assinado." />
                <button type="submit" className="botao">Solicitar complementação</button>
              </form>
            )}
          </section>

          {aberta && (
            <section className="painel-cartao" aria-labelledby="obs">
              <header className="painel-faixa"><h2 id="obs">Registrar observação</h2></header>
              <form action={observacaoAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <label htmlFor="interna">Observação interna (só a equipe vê)</label>
                <textarea id="interna" name="interna" maxLength={1000} rows={2} />
                <label htmlFor="publica">Observação para o solicitante</label>
                <textarea id="publica" name="publica" maxLength={1000} rows={2} />
                <button type="submit" className="botao">Registrar observação</button>
              </form>
            </section>
          )}

          {aberta && (
            <section className="painel-cartao" aria-labelledby="decisao">
              <header className="painel-faixa"><h2 id="decisao">Decisão</h2></header>
              <form action={decidirMudancaAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                {permissoes.has('mudancas.obras')
                  ? <button className="botao" type="submit" name="decisao" value="aprovada">Aprovar (Setor de Obras)</button>
                  : <p><small>A aprovação é do Setor de Obras.</small></p>}
                <label htmlFor="motivo">Motivo da recusa</label>
                <input id="motivo" name="motivo" maxLength={500} />
                <button className="botao botao-perigo" type="submit" name="decisao" value="recusada">Recusar</button>
                <p><small>Documentos e pré-requisitos são conferidos em <Link href="/admin/servicos">Serviços online</Link>. A aprovação continua exigindo todos eles.</small></p>
              </form>
            </section>
          )}
          {!aberta && <p><BotaoVisualizarDocumento doc={{ url: `/admin/servicos/mudanca/${d.id}/decisao/pdf?modo=visualizar`, urlDownload: `/admin/servicos/mudanca/${d.id}/decisao/pdf`, nome: `Decisão · ${d.protocolo}`, categoria: 'Autorização de mudança', situacao: d.estado === 'aprovada' ? 'Aprovada' : 'Recusada', permitirImpressao: true }} rotulo="Visualizar decisão" /></p>}
        </div>
      </div>
    </>
  );
}
