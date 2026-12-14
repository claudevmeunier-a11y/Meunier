import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';
import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, minhasVisitas, vagasDoMes } from '@/src/servicos/food_truck';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { cancelarVisitaAcao } from './acoes';
import { FormularioFicha, ICONE, MenuFoodTruck, ROTULO } from './componentes';
import { AgendaMes } from './agenda-mes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Food Truck · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; dia?: string }> }) {
  const { ok, erro, mes: mesParam, dia: diaParam } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }

  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const regulamento = await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck');
  const bloqueioRow = ficha
    ? (await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => c.query(
        `SELECT to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck
          WHERE organizacao_id = $1 AND usuario_id = $2 AND bloqueado_ate >= CURRENT_DATE`,
        [sessao.ctx.organizacaoId, sessao.ctx.usuarioId],
      ))).rows[0]
    : undefined;

  const avisos = (
    <>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      {bloqueioRow && (
        <div role="alert" className="ft-alerta">
          <span className="ft-alerta-icone" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></svg>
          </span>
          <span className="ft-alerta-texto">
            <strong>Agendamentos temporariamente bloqueados</strong>
            <span>Seu Food Truck está bloqueado para novas visitas até {String(bloqueioRow.ate).split('-').reverse().join('/')}, por faltas.</span>
          </span>
        </div>
      )}
    </>
  );

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesValido = /^\d{4}-\d{2}$/.test(mesParam ?? '') && Number(mesParam!.slice(5)) >= 1 && Number(mesParam!.slice(5)) <= 12;
  const ano = mesValido ? Number(mesParam!.slice(0, 4)) : anoAtual;
  const mes = mesValido ? Number(mesParam!.slice(5)) : mesAtual;
  const vagas = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const agenda = await agendaDoMes(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, ano, mes);
  const diaValido = /^\d{4}-\d{2}-\d{2}$/.test(diaParam ?? '') && diaParam!.startsWith(`${ano}-${String(mes).padStart(2, '0')}`) ? diaParam! : null;

  if (!ficha) {
    return (
      <div className="perfis-tela portal-tela ft-campos">
        <div className="perfis-titulo">
          <h1>Food Truck</h1>
          <span className="perfis-titulo-linha" aria-hidden="true" />
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
        </div>
        <p className="ft-subtitulo">Gerencie seu cadastro e agende visitas ao condomínio.</p>
        <Saudacao nome={nome}>
          <p className="inicio-complemento">Acompanhe seu cadastro, agendamentos e histórico.</p>
        </Saudacao>
        <MenuFoodTruck ativo="inicio" />
        {avisos}
        <section className="ft-pendente" aria-labelledby="cadastro-pendente">
          <div className="ft-pendente-icone" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 3h6v3H9zM9 11h1M13 11h2M9 15l1.5 1.5L14 13M9 19h6" /></svg>
          </div>
          <div className="ft-pendente-texto">
            <span className="ft-pendente-selo">Cadastro pendente</span>
            <h2 id="cadastro-pendente">Finalize seu cadastro</h2>
            <p>Preencha os dados do seu Food Truck para liberar o agendamento de visitas.</p>
          </div>
          <a className="ft-pendente-botao" href="/portal/food-truck/ficha">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z" /><path d="M14 6l3 3" /></svg>
            <span>Preencher cadastro</span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </a>
        </section>
        <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-mes-pendente">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
            <h2 id="agenda-mes-pendente">Agenda do mês</h2>
          </header>
          <div className="perfis-corpo">
            <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
            <p><a className="botao" href="/portal/food-truck/ficha">Preencher cadastro</a></p>
            <AgendaMes ano={ano} mes={mes} vagas={vagas} agenda={agenda} hoje={hoje} diaSelecionado={diaValido} />
          </div>
        </section>
      </div>
    );
  }

  const visitas = await minhasVisitas(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje);


  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>{ficha.nome}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
      </div>
      <p className="ft-subtitulo">Gestão de visitas e agendamentos</p>
      {regulamento && <p><a href="/portal/regulamento/food_truck" target="_blank" rel="noopener">Ler o regulamento do Food Truck (PDF)</a></p>}
      <Saudacao nome={nome}>
        <p className="inicio-complemento">Agende suas visitas e acompanhe sua programação.</p>
      </Saudacao>
      <MenuFoodTruck ativo="inicio" />
      {avisos}

      <section className="perfis-bloco portal-bloco" aria-labelledby="proximos">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M8 12l3 3 5-6" /></svg>
          <h2 id="proximos">Próximos agendamentos</h2>
        </header>
        <div className="perfis-corpo">
          {visitas.length === 0 && (
            <p className="perfis-vazio">Você não tem visitas marcadas. Use <a href="/portal/food-truck/agendar">Agendar visita</a> para escolher uma data.</p>
          )}
          <p><a href="/portal/food-truck/historico">Ver todas as minhas visitas (histórico)</a></p>
          <ul className="perfis-lista">
            {visitas.map((v) => (
              <li className="ft-linha" key={v.id}>
                <span className="ft-linha-texto">
                  <strong>{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong> · {ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria} · 18h às 22h
                </span>
                <details className="ft-cancelar-caixa">
                  <summary className="ft-cancelar">Cancelar</summary>
                  <div className="ft-cancelar-confirma">
                    <p>Cancelar esta visita? A vaga ficará disponível para outros food trucks.</p>
                    <form action={cancelarVisitaAcao}>
                      <input type="hidden" name="id" value={v.id} />
                      <button className="ft-cancelar ft-cancelar-sim" type="submit">Confirmar cancelamento</button>
                    </form>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-mes">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
          <h2 id="agenda-mes">Agenda do mês</h2>
        </header>
        <div className="perfis-corpo">
          <AgendaMes ano={ano} mes={mes} vagas={vagas} agenda={agenda} hoje={hoje} diaSelecionado={diaValido} />
        </div>
      </section>
      {bloqueioRow ? (
        <p className="ft-agendar-nova" aria-disabled="true"><span>Agendar nova visita</span><small>Indisponível enquanto o Food Truck estiver bloqueado.</small></p>
      ) : (
        <a className="ft-agendar-nova" href="/portal/food-truck/agendar">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M12 12v5M9.5 14.5h5" /></svg>
          <span>Agendar nova visita</span>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </a>
      )}
    </div>
  );
}
