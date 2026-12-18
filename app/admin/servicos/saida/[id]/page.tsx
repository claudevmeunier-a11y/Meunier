import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { detalheSaida } from '@/src/painel/saida';
import { colaboradoresAtendimento } from '@/src/painel/processo';
import { situacaoPrazo } from '@/src/painel/administrativo';
import { dataCurta, hojeSaoPaulo } from '@/src/painel/datas';
import { decidirSaidaDetalheAcao, observacaoSaidaAcao, responsavelSaidaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicado de saída · Administração · Golden Park Ecolazer Residence' };

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
const ESTADO = { aguardando_validacao: 'Aguardando validação', validado: 'Validado', recusado: 'Recusado' } as const;
const SELO = { vencido: 'Vencido', hoje: 'Vence hoje', amanha: 'Vence amanhã', futuro: '', sem_prazo: 'Sem prazo' } as const;

export default async function Pagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('servicos.decidir')) return <p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para analisar solicitações.</p>;
  const d = await detalheSaida(obterPool(), ctx, id);
  if (!d) notFound();
  const aberto = d.estado === 'aguardando_validacao';
  const colaboradores = aberto ? await colaboradoresAtendimento(obterPool(), ctx) : [];
  const sit = situacaoPrazo(d.prazo, hojeSaoPaulo());

  return (
    <>
      <p className="processo-voltar"><Link href="/admin/painel#ocorrencias">‹ Voltar às ocorrências</Link></p>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Comunicado de saída</h1>
          <p className="painel-data">Protocolo {d.protocolo} · Unidade {d.unidade}</p>
        </div>
        <span className={`status ${d.estado === 'validado' ? 'status-ok' : d.estado === 'recusado' ? 'status-pendencia' : 'status-andamento'}`}>{ESTADO[d.estado]}</span>
      </div>
      {ok && <p className="perfis-aviso" role="status">{ok}</p>}
      {erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{erro}</p>}

      <div className="painel-conteudo">
        <div className="processo-coluna">
          <section className="painel-cartao" aria-labelledby="dados">
            <header className="painel-faixa"><h2 id="dados">Dados do comunicado</h2></header>
            <dl className="processo-dados">
              <div><dt>Pessoa</dt><dd>{d.pessoa.nome}</dd></div>
              <div><dt>E-mail</dt><dd>{d.pessoa.email}</dd></div>
              <div><dt>Vínculo</dt><dd>{d.vinculo}</dd></div>
              <div><dt>Unidade</dt><dd><Link href={`/admin/unidades/${d.unidadeId}`}>{d.unidade}</Link></dd></div>
              <div><dt>Data de saída</dt><dd>{dataCurta(d.dataSaida)}</dd></div>
              <div><dt>Origem</dt><dd>{d.origem.tipo === 'administracao' ? `Administração${d.origem.abertoPor ? ` (${d.origem.abertoPor})` : ''}` : 'Portal do Morador'}</dd></div>
              <div><dt>Aberto em</dt><dd>{quando(d.abertaEm)}</dd></div>
              <div><dt>Prazo</dt><dd>{!aberto ? '—' : sit === 'futuro' ? dataCurta(d.prazo!) : <span className={`painel-selo painel-selo-${sit}`}>{SELO[sit]}{d.prazo && sit !== 'sem_prazo' ? ` (${dataCurta(d.prazo)})` : ''}</span>}</dd></div>
              <div><dt>Colaborador responsável</dt><dd>{d.responsavel ? `${d.responsavel.nome} (desde ${quando(d.responsavel.desde)})` : 'Sem responsável'}</dd></div>
              {d.motivoRecusa && <div><dt>Motivo da recusa</dt><dd>{d.motivoRecusa}</dd></div>}
            </dl>
          </section>
          <section className="painel-cartao" aria-labelledby="hist">
            <header className="painel-faixa"><h2 id="hist">Histórico de movimentações</h2></header>
            <ol className="processo-lista">
              {d.historico.map((h, i) => (
                <li key={i}>
                  <strong>{h.acao}</strong>
                  <small>{quando(h.em)}{h.responsavel ? ` · ${h.responsavel}` : ''}</small>
                  {h.observacaoPublica && <p>Para o morador: {h.observacaoPublica}</p>}
                  {h.observacaoInterna && <p className="processo-interna">Interna: {h.observacaoInterna}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="processo-coluna">
          {aberto && (
            <section className="painel-cartao" aria-labelledby="atend">
              <header className="painel-faixa"><h2 id="atend">Atendimento</h2></header>
              <div className="perfis-conteudo processo-form">
                <p>{d.responsavel ? <>Responsável: <strong>{d.responsavel.id === ctx.usuarioId ? 'você' : d.responsavel.nome}</strong></> : 'Ninguém assumiu este atendimento ainda.'}</p>
                {!d.responsavel && (
                  <form action={responsavelSaidaAcao}>
                    <input type="hidden" name="id" value={d.id} /><input type="hidden" name="modo" value="assumir" />
                    <button type="submit" className="botao">Assumir atendimento</button>
                  </form>
                )}
                <form action={responsavelSaidaAcao} className="processo-form">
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
          {aberto && (
            <section className="painel-cartao" aria-labelledby="obs">
              <header className="painel-faixa"><h2 id="obs">Registrar observação</h2></header>
              <form action={observacaoSaidaAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <label htmlFor="interna">Observação interna (só a equipe vê)</label>
                <textarea id="interna" name="interna" maxLength={1000} rows={2} />
                <label htmlFor="publica">Observação para o morador</label>
                <textarea id="publica" name="publica" maxLength={1000} rows={2} />
                <button type="submit" className="botao">Registrar observação</button>
              </form>
            </section>
          )}
          {aberto && (
            <section className="painel-cartao" aria-labelledby="decisao">
              <header className="painel-faixa"><h2 id="decisao">Decisão</h2></header>
              <form action={decidirSaidaDetalheAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="id" value={d.id} />
                <p><small>Ao validar, {d.vinculo === 'Proprietário' ? 'o vínculo de proprietário é mantido' : `o vínculo de ${d.vinculo.toLowerCase()} é encerrado em ${dataCurta(d.dataSaida)}`}.</small></p>
                <button className="botao" type="submit" name="decisao" value="validado">Validar saída</button>
                <label htmlFor="motivo">Motivo da recusa</label>
                <input id="motivo" name="motivo" maxLength={500} />
                <button className="botao botao-perigo" type="submit" name="decisao" value="recusado">Recusar</button>
              </form>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
