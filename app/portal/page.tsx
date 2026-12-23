import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';
import { redirect } from 'next/navigation';
import { minhasUnidades } from '@/src/cadastro/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import type { ChaveIcone } from '@/src/site/areas';
import { atalhosDaConta } from '@/src/site/atalhos_portal';
import { dataPorExtenso, hojeSaoPaulo } from '@/src/painel/datas';
import { Icone } from '@/src/site/icones';
import { IndicadorGerencial } from '@/src/site/admin/indicador';
import { painelDoMorador } from '@/src/painel/morador';
import { emailDoUsuario } from '@/src/identidade/servico';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { listarAgenda } from '@/src/painel/agenda';
import { CALENDARIOS } from '@/src/servicos/eventos_associacao';
import { listarPublicados } from '@/src/comunicacao/servico';
import { DestaquesRotativos, type Destaque } from './destaques-rotativos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Início · Golden Park Ecolazer Residence' };


export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal');
  const pool = obterPool();

  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  // Food truck é terceirizado, não é morador: sem portal do morador, a página mostra só os cartões das áreas dele.
  // Cartões: só as áreas que este perfil pode usar (o servidor confere de novo em cada tela).
  const atalhos = await atalhosDaConta(pool, permissoes);
  // Contas da administração: a tela inicial é o painel administrativo (mesmo dashboard do Gestor do sistema).
  if (atalhos.some((a) => a.grupo === 'Administração')) redirect('/admin/painel');

  // Dados do portal só para quem tem acesso ao portal do morador.
  let temPortal = permissoes.has('portal.acessar');
  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  let unidade: string | null = null;
  let unidadeId: string | null = null;
  if (temPortal) {
    try {
      const primeira = (await minhasUnidades(pool, sessao.ctx).catch(() => []))[0];
      unidade = primeira?.unidade.identificador ?? null;
      unidadeId = primeira?.unidade.id ?? null;
    } catch (erro) {
      if (!(erro instanceof ErroAutorizacao)) throw erro;
      temPortal = false;
    }
  }

  // Morador e Gestor do sistema: mesmo padrão do Painel administrativo (menu lateral, barra superior e cartões por grupo).
  if (temPortal || permissoes.has('sistema.configurar')) {
    const grupos = [
      { id: 'grupo-admin', titulo: 'Administração', icone: 'escudo' as ChaveIcone, itens: atalhos.filter((a) => a.grupo === 'Administração') },
      { id: 'grupo-portal', titulo: 'Portal', icone: 'casa' as ChaveIcone, itens: atalhos.filter((a) => a.grupo === 'Portal') },
    ].filter((g) => g.itens.length > 0);
    // Contas da administração usam o menu lateral: a tela inicial não repete os quadros de atalhos.
    const mostrarAtalhos = !grupos.some((g) => g.id === 'grupo-admin');
    const hoje = hojeSaoPaulo();
    const visao = temPortal ? await painelDoMorador(pool, sessao.ctx, { email: await emailDoUsuario(pool, sessao.ctx.usuarioId).catch(() => null), unidadeId, hoje }) : null;
    const emAndamento = visao?.solicitacoes?.filter((x) => x.andamento).length ?? 0;
    // Agenda dinâmica: eventos de hoje da Agenda Oficial (a mesma da administração) alternando com os comunicados publicados.
    const [eventosHoje, comunicados] = temPortal ? await Promise.all([
      listarAgenda(pool, sessao.ctx, hoje, hoje).then((a) => a.itens).catch(() => []),
      listarPublicados(pool, sessao.ctx).catch(() => []),
    ]) : [[], []];
    const podeAgenda = permissoes.has('agenda.ver');
    const evs: Destaque[] = [...eventosHoje].sort((a, b) => (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '')).map((e) => ({ tipo: 'evento', titulo: e.titulo, horario: e.horaInicio ? `${e.horaInicio.slice(0, 5)}${e.horaFim ? `–${e.horaFim.slice(0, 5)}` : ''}` : null, categoria: CALENDARIOS[e.calendario as keyof typeof CALENDARIOS] ?? 'Associação', local: e.local, href: podeAgenda ? `/portal/agenda/evento?data=${e.data}&id=${encodeURIComponent(e.id)}` : undefined, imagem: e.imagemUrl }));
    const coms: Destaque[] = comunicados.slice(0, 6).map((c) => ({ tipo: 'comunicado', titulo: c.titulo, resumo: c.corpo.replace(/\s+/g, ' ').trim().slice(0, 180), data: c.publicadoEm ? new Date(c.publicadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : null }));
    // Intercala: evento, comunicado, evento, comunicado...
    const destaques: Destaque[] = [];
    for (let i = 0; i < Math.max(evs.length, coms.length); i++) { if (evs[i]) destaques.push(evs[i]!); if (coms[i]) destaques.push(coms[i]!); }
    return (
      <>
        <div className="painel-topo">
          <div>
            <h1 className="painel-titulo">{nome ? `Olá, ${nome}!` : 'Olá!'}</h1>
            <p className="painel-data">{dataPorExtenso(hojeSaoPaulo())}{unidade ? ` · Unidade ${unidade}` : ''}</p>
          </div>
        </div>
        {temPortal && <DestaquesRotativos itens={destaques} dataHoje={hoje.split('-').reverse().join('/')} />}
        {visao && (
          <>
            <section className="painel-indicadores" aria-label="Resumo da unidade">
              {visao.solicitacoes && <IndicadorGerencial href="#minhas-solicitacoes" rotulo="Solicitações em andamento" valor={emAndamento} periodo="Mudança, saída e ocorrências" tom="dourado" icone={<Icone chave="doc" />} />}
              {visao.reservas && <IndicadorGerencial href="/portal/reservas" rotulo="Próximas reservas" valor={visao.reservas.length} periodo="De hoje em diante" tom="verde" icone={<Icone chave="calendario" />} />}
              {visao.ocorrenciasAbertas !== null && <IndicadorGerencial href="/portal/servicos" rotulo="Ocorrências abertas" valor={visao.ocorrenciasAbertas} periodo="Aguardando resposta" tom="vermelho" icone={<Icone chave="megafone" />} />}
              {visao.fichaEmAnalise !== null && <IndicadorGerencial href="/portal/unidade" rotulo="Ficha em análise" valor={visao.fichaEmAnalise} periodo={unidade ? `Unidade ${unidade}` : 'Minha unidade'} tom="dourado" icone={<Icone chave="predio" />} />}
            </section>

            {visao.solicitacoes && (
              <section className="painel-cartao" id="minhas-solicitacoes" aria-labelledby="sol-morador">
                <header className="painel-faixa"><Icone chave="doc" /><h2 id="sol-morador">Minhas solicitações</h2></header>
                {visao.solicitacoes.length === 0 ? <p className="perfis-vazio">Nenhuma solicitação feita até agora.</p> : (
                  <table className="painel-tabela">
                    <thead><tr><th scope="col">Solicitação</th><th scope="col">Situação</th><th scope="col">Ação</th></tr></thead>
                    <tbody>
                      {visao.solicitacoes.slice(0, 6).map((x) => (
                        <tr key={`${x.tipo}-${x.protocolo}`}>
                          <td data-rotulo="Solicitação"><strong>{x.tipo}</strong><small>{x.protocolo}</small></td>
                          <td data-rotulo="Situação"><span className={`status ${x.andamento ? 'status-andamento' : 'status-ok'}`}>{x.situacao}</span></td>
                          <td><a href={x.href} className="painel-analisar">Acompanhar ›</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            )}

            <div className="painel-morador-colunas">
              {visao.reservas && (
                <section className="painel-cartao" aria-labelledby="res-morador">
                  <header className="painel-faixa"><Icone chave="calendario" /><h2 id="res-morador">Próximas reservas</h2><a className="painel-faixa-acao" href="/portal/reservas">Reservar</a></header>
                  {visao.reservas.length === 0 ? <p className="perfis-vazio">Nenhuma reserva marcada.</p> : (
                    <ul className="painel-morador-lista">
                      {visao.reservas.slice(0, 5).map((r, i) => (
                        <li key={i}><strong>{r.espaco}</strong><span>{r.data.split('-').reverse().join('/')} · {String(r.hora).padStart(2, '0')}h{r.estado === 'pendente' ? ' · aguardando aprovação' : ''}</span></li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
              {visao.eventos && (
                <section className="painel-cartao" aria-labelledby="ev-morador">
                  <header className="painel-faixa"><Icone chave="megafone" /><h2 id="ev-morador">Agenda da associação</h2><a className="painel-faixa-acao" href="/portal/eventos">Ver agenda</a></header>
                  {visao.eventos.length === 0 ? <p className="perfis-vazio">Nenhum evento programado.</p> : (
                    <ul className="painel-morador-lista">
                      {visao.eventos.map((e, i) => (
                        <li key={i}><a href={e.href} className="painel-morador-evento"><strong>{e.titulo}</strong><span>{e.data.split('-').reverse().join('/')}</span></a></li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </>
        )}
        {/* Morador: sem o quadro "Acesso rápido" (as áreas ficam no menu lateral). */}
        {mostrarAtalhos && !visao && grupos.map((g) => (
          <section className="painel-cartao painel-atalhos" aria-labelledby={g.id} key={g.id}>
            <header className="painel-faixa"><Icone chave={g.icone} /><h2 id={g.id}>{visao && g.id === 'grupo-portal' ? 'Acesso rápido' : g.titulo}</h2></header>
            <nav className="inicio-grade" aria-labelledby={g.id}>
              {g.itens.map((a) => (
                <a className="inicio-cartao" href={a.href} key={a.href}>
                  <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
                  <span className="inicio-cartao-titulo">{a.titulo}</span>
                </a>
              ))}
            </nav>
          </section>
        ))}
      </>
    );
  }
  return (
    <div className="portal-tela inicio">
      <Saudacao nome={nome} />
      {atalhos.length > 0 ? (
        <nav aria-label="Áreas liberadas para você" className="inicio-grade">
          {atalhos.map((a) => (
            <a className="inicio-cartao" href={a.href} key={a.href}>
              <span className="inicio-cartao-icone"><Icone chave={a.icone as ChaveIcone} /></span>
              <span className="inicio-cartao-titulo">{a.titulo}</span>
            </a>
          ))}
        </nav>
      ) : (
        <p role="status" className="perfis-aviso">Sua conta ainda não tem áreas liberadas. Fale com a administração.</p>
      )}
    </div>
  );
}
