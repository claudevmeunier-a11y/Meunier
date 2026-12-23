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
import { AgendaMesConsulta } from '@/src/site/agenda-mes';
import { dataValida, gradeDoMes, mesPorExtenso, somarMeses } from '@/src/painel/datas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Início · Golden Park Ecolazer Residence' };


export default async function Pagina({ searchParams }: { searchParams: Promise<{ data?: string; evento?: string }> }) {
  const busca = await searchParams;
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
    const dataMes = busca.data && dataValida(busca.data) ? busca.data : hoje;
    const gradeMes = gradeDoMes(dataMes);
    const tituloMes = mesPorExtenso(dataMes);
    const mes = temPortal && podeAgenda ? await listarAgenda(pool, sessao.ctx, gradeMes[0]!, gradeMes[41]!)
      .then((a) => ({ itens: a.itens, data: dataMes, titulo: tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1) })).catch(() => null) : null;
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
        {/* Agenda do mês igual à da administração, só para consulta. */}
        {mes && <AgendaMesConsulta pool={pool} ctx={sessao.ctx} itens={mes.itens} data={mes.data} hoje={hoje} titulo={mes.titulo}
          anterior={somarMeses(mes.data, -1)} proximo={somarMeses(mes.data, 1)} evento={busca.evento}
          href={(q) => `/portal?data=${q.data ?? mes.data}${q.evento ? `&evento=${encodeURIComponent(q.evento)}` : ''}`} />}
        {/* Tela inicial do morador (dez/2026): só a saudação e a agenda dinâmica. Indicadores, solicitações, reservas e o quadro de agenda saíram desta tela. */}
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
