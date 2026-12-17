import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { Saudacao } from '@/src/site/saudacao';
import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, minhasVisitas, vagasDoMes } from '@/src/servicos/food_truck';
import { podeConfirmarPresenca } from '@/src/servicos/food_truck_automacao';
import { minhasInscricoesFila } from '@/src/servicos/food_truck_fila';
import { regulamentoPendente } from '@/src/servicos/regulamentos';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { cancelarVisitaAcao, confirmarVisitaAcao } from './acoes';
import { AceiteRegulamento, FormularioFicha, ICONE, ROTULO } from './componentes';
import { AgendaMes } from './agenda-mes';
import { AgendamentoCancelavel } from './agendamento-cancelavel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Food Truck · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; dia?: string; enviado?: string }> }) {
  const { ok, erro, mes: mesParam, dia: diaParam, enviado } = await searchParams;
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
  const bloqueioRow = ficha
    ? (await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => c.query(
        `SELECT to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck
          WHERE organizacao_id = $1 AND usuario_id = $2 AND bloqueado_ate >= CURRENT_DATE`,
        [sessao.ctx.organizacaoId, sessao.ctx.usuarioId],
      ))).rows[0]
    : undefined;

  const versaoPendente = ficha ? await regulamentoPendente(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId) : null;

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
      {versaoPendente && <AceiteRegulamento versao={versaoPendente} />}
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
        <Saudacao nome={nome} semOlivia>
          <p className="inicio-complemento">Acompanhe seu cadastro, agendamentos e histórico.</p>
        </Saudacao>
        {avisos}
        <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-mes-pendente">
          <div className="perfis-corpo">
            <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
            <p><a className="botao" href="/portal/food-truck/ficha">Preencher cadastro</a></p>
            <AgendaMes ano={ano} mes={mes} vagas={vagas} agenda={agenda} hoje={hoje} diaSelecionado={diaValido} />
            <p><a className="botao" href="/portal/food-truck/agendar">Agendar visita</a> <a className="botao" href="/portal/food-truck/historico">Histórico</a></p>
          </div>
        </section>
      </div>
    );
  }

  const visitas = await minhasVisitas(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje);
  // Regularidade: visitas já passadas que não viraram falta. Sem visitas passadas, 100%.
  const passadas = (await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => c.query(
    `SELECT count(*)::int AS total, count(*) FILTER (WHERE estado <> 'falta')::int AS sem_falta
       FROM servicos.agendamentos_food_truck
      WHERE organizacao_id = $1 AND agendado_por = $2 AND data < $3 AND estado IN ('agendada','confirmada','falta')`,
    [sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje],
  ))).rows[0] as { total: number; sem_falta: number };
  const regularidade = passadas.total === 0 ? 100 : Math.round((passadas.sem_falta / passadas.total) * 100);
  const emEspera = (await minhasInscricoesFila(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje)).length;
  const faltas = (await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => c.query(
    `SELECT count(*)::int AS total FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND agendado_por = $2 AND estado = 'falta'`,
    [sessao.ctx.organizacaoId, sessao.ctx.usuarioId],
  ))).rows[0]?.total ?? 0;
  const proxima = visitas[0];
  const dataProxima = proxima ? new Date(`${proxima.data}T00:00:00Z`) : null;

  return (
    <div className="perfis-tela portal-tela ft-campos ft-inicio">
      <Saudacao nome={nome} semOlivia>
        <p className="inicio-complemento">Gerencie seu cadastro, agenda de visitas e acompanhe seus agendamentos.</p>
      </Saudacao>
      {avisos}

      {(bloqueioRow || enviado === '1') && (
        <section className={`ft-status ${bloqueioRow ? 'ft-status-bloqueado' : 'ft-status-ok'}`} aria-labelledby="status-ft">
          <span className="ft-status-icone" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d={bloqueioRow ? 'M12 7v6M12 16h.01' : 'M8 12l3 3 5-6'} /></svg>
          </span>
          <span className="ft-status-texto">
            <strong id="status-ft">{bloqueioRow ? 'Bloqueado para novos agendamentos' : 'Cadastro enviado'}</strong>
            <span>{bloqueioRow ? `Bloqueio até ${String(bloqueioRow.ate).split('-').reverse().join('/')}, por faltas.` : 'Seu Food Truck está cadastrado para agendar visitas.'}</span>
          </span>
        </section>
      )}

      <section className="ft-proxima" aria-labelledby="proxima-visita">
        <header className="ft-proxima-faixa">
          <h2 id="proxima-visita">Próxima visita</h2>
          <a href="#agenda-mes">Ver agenda</a>
        </header>
        {dataProxima ? (
          <div className="ft-proxima-corpo">
            <div className="ft-proxima-data">
              <span>{dataProxima.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase()}</span>
              <strong>{dataProxima.getUTCDate()}</strong>
              <span>{dataProxima.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase()}</span>
            </div>
            <ul className="ft-proxima-info">
              <li>Categoria: {ROTULO[proxima!.categoria as keyof typeof ROTULO] ?? proxima!.categoria}</li>
              <li>Horário: 18h às 22h</li>
            </ul>
          </div>
        ) : (
          <p className="ft-proxima-vazio">Você não tem visita agendada. <a href="/portal/food-truck/agendar">Agendar visita</a></p>
        )}
      </section>

      <div className="ft-indicadores">
        <div className="ft-indicador">
          <strong>{visitas.length}</strong>
          <span>Visitas agendadas</span>
        </div>
        <div className="ft-indicador">
          <strong>{faltas}</strong>
          <span>Faltas</span>
        </div>
        <div className="ft-indicador">
          <strong>{emEspera}</strong>
          <span>Em espera</span>
        </div>
        <div className="ft-indicador">
          <strong>{regularidade}%</strong>
          <span>Regularidade</span>
        </div>
      </div>

      <section className="perfis-bloco portal-bloco" aria-labelledby="proximos">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M8 12l3 3 5-6" /></svg>
          <h2 id="proximos">Próximos agendamentos</h2>
        </header>
        <div className="perfis-corpo">
          {visitas.length === 0 && (
            <p className="perfis-vazio">Você não tem visitas marcadas. Use <a href="/portal/food-truck/agendar">Agendar visita</a> para escolher uma data.</p>
          )}
          {visitas.length > 0 && (
            <ul className="ft-agendamentos">
              {visitas.map((v) => (
                <AgendamentoCancelavel
                  key={v.id}
                  id={v.id}
                  data={new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                  detalhe={`${ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria} · 18h às 22h${v.estado === 'confirmada' ? ' · Presença confirmada' : ''}`}
                  acao={cancelarVisitaAcao}
                  confirmarAcao={podeConfirmarPresenca(v.data, v.estado, new Date()) ? confirmarVisitaAcao : undefined}
                />
              ))}
            </ul>
          )}
          <a className="ft-agendamentos-historico" href="/portal/food-truck/historico">
            <svg {...ICONE}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></svg>
            <span>Ver histórico de visitas</span>
            <svg {...ICONE} className="ft-agendamentos-seta"><path d="M9 6l6 6-6 6" /></svg>
          </a>
        </div>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-mes">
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
      <p><a className="botao" href="/portal/food-truck/historico">Histórico</a></p>
    </div>
  );
}
