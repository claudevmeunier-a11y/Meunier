import { FotoFornecedor } from '@/src/site/admin/foto_fornecedor';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { saudacao } from '@/src/painel/resumo_dia';
import { dataPorExtenso } from '@/src/painel/datas';
import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { minhasVisitas } from '@/src/servicos/food_truck';
import { podeConfirmarPresenca } from '@/src/servicos/food_truck_automacao';
import { minhasInscricoesFila } from '@/src/servicos/food_truck_fila';
import { regulamentoPendente } from '@/src/servicos/regulamentos';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { cancelarVisitaAcao, confirmarVisitaAcao } from './acoes';
import { AceiteRegulamento, FormularioFicha, ICONE, ROTULO } from './componentes';
import { parametrosFoodTruck, textoHorario } from '@/src/servicos/food_truck_parametros';
import { AgendamentoCancelavel } from './agendamento-cancelavel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Food Truck · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; dia?: string; enviado?: string }> }) {
  const { ok, erro, enviado } = await searchParams;
  const sessao = await sessaoBase();
  // Sem sessão (ex.: link do e-mail aberto no celular): vai para o login e volta para esta tela.
  if (!sessao) redirect('/entrar?destino=/portal/food-truck');
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }

  const nome = await nomeDeBoasVindasDaConta(pool, sessao.ctx.usuarioId);
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const fotoUrl = await urlFotoPerfil(pool, sessao.ctx.usuarioId).catch(() => null);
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
  const parametros = await parametrosFoodTruck(pool, sessao.ctx.organizacaoId);

  if (!ficha) {
    return (
      <div className="perfis-tela portal-tela ft-campos">
        <div className="perfis-titulo">
          <h1>Início</h1>
          <span className="perfis-titulo-linha" aria-hidden="true" />
        </div>
        <p className="painel-data">{saudacao()}{nome ? `, ${nome.split(/\s+/)[0]}` : ''} · {dataPorExtenso(hoje)}</p>
        {avisos}
        <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-mes-pendente">
          <div className="perfis-corpo">
            <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
            <p><a className="botao" href="/portal/food-truck/ficha">Preencher cadastro</a></p>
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

  return (
    <div className="perfis-tela portal-tela ft-campos ft-inicio">
      <style>{`
        .ft-inicio .ft-portal-topo {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          align-items: center;
          gap: 12px 24px;
        }
        .ft-inicio .ft-portal-topo .perfis-titulo { margin: 0; min-width: 0; }
        .ft-inicio .ft-portal-topo .perfis-titulo h1 { overflow-wrap: anywhere; }
        .ft-inicio .ft-portal-avaliacao {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 5px;
          color: var(--ds-texto);
        }
        .ft-inicio .ft-portal-estrelas { display: flex; align-items: center; gap: 4px; color: var(--ds-dourado); }
        .ft-inicio .ft-portal-estrelas svg { width: 34px; height: 34px; flex: 0 0 34px; }
        .ft-inicio .ft-portal-avaliacao small { font-size: .8rem; line-height: 1.2; }
        @media (max-width: 650px) {
          .ft-inicio .ft-portal-topo { grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; }
          .ft-inicio .ft-portal-topo .perfis-titulo h1 { font-size: clamp(1rem, 4vw, 1.5rem); }
          .ft-inicio .ft-portal-estrelas { gap: 2px; }
          .ft-inicio .ft-portal-estrelas svg { width: 23px; height: 23px; flex-basis: 23px; }
          .ft-inicio .ft-portal-avaliacao small { font-size: .7rem; text-align: center; }
          .ft-inicio .ft-portal-foto .ft-foto-normal { width: 54px; height: 54px; }
        }
        @media (max-width: 380px) {
          .ft-inicio .ft-portal-estrelas svg { width: 18px; height: 18px; flex-basis: 18px; }
        }
      `}</style>
      <div className="ft-portal-topo">
        <div className="perfis-titulo">
          <h1>{ficha.nome}</h1>
          <span className="perfis-titulo-linha" aria-hidden="true" />
        </div>
        <div className="ft-portal-avaliacao" role="group" aria-label="Avaliação dos moradores">
          <div className="ft-portal-estrelas" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <svg key={i} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12 3 2.8 5.67 6.26.91-4.53 4.42 1.07 6.24L12 17.3l-5.6 2.94 1.07-6.24L2.94 9.58l6.26-.91L12 3Z" />
              </svg>
            ))}
          </div>
          <small>Sem avaliações</small>
        </div>
        <a href="/portal/food-truck/ficha" className="ft-portal-foto" title="Abrir minha ficha e foto de perfil">
          <FotoFornecedor src={fotoUrl} nome={ficha.nome} />
        </a>
      </div>
      <p className="painel-data">{saudacao()} · {dataPorExtenso(hoje)}</p>
      {avisos}

      {(bloqueioRow || enviado === '1' || enviado === 'atualizado') && (
        <section className={`ft-status ${bloqueioRow ? 'ft-status-bloqueado' : 'ft-status-ok'}`} aria-labelledby="status-ft">
          <span className="ft-status-icone" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d={bloqueioRow ? 'M12 7v6M12 16h.01' : 'M8 12l3 3 5-6'} /></svg>
          </span>
          <span className="ft-status-texto">
            <strong id="status-ft">{bloqueioRow ? 'Bloqueado para novos agendamentos' : enviado === 'atualizado' ? 'Cadastro atualizado' : 'Cadastro enviado'}</strong>
            <span>{bloqueioRow ? `Bloqueio até ${String(bloqueioRow.ate).split('-').reverse().join('/')}, por faltas.` : enviado === 'atualizado' ? 'As alterações do seu cadastro foram salvas.' : 'Seu Food Truck está cadastrado para agendar visitas.'}</span>
          </span>
        </section>
      )}

      <div className="ft-indicadores">
        <div className="ft-indicador ft-indicador-verde">
          <strong>{visitas.length}</strong>
          <span>Visitas agendadas</span>
        </div>
        <div className="ft-indicador ft-indicador-vermelho">
          <strong>{faltas}</strong>
          <span>Faltas</span>
        </div>
        <div className="ft-indicador ft-indicador-amarelo">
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
            <p className="perfis-vazio">Você não tem visitas marcadas.</p>
          )}
          {visitas.length > 0 && (
            <ul className="ft-agendamentos">
              {visitas.map((v) => (
                <AgendamentoCancelavel
                  key={v.id}
                  id={v.id}
                  data={new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                  detalhe={`${ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria} · ${v.horario ? `${v.horario.inicio.replace(':00', 'h')} às ${v.horario.fim.replace(':00', 'h')}` : textoHorario(parametros)}`}
                  horaLimite={parametros.horaLimite}
                  acao={cancelarVisitaAcao}
                  confirmada={v.estado === 'confirmada'}
                  confirmarAcao={podeConfirmarPresenca(v.data, v.estado, new Date(), parametros.horaLimite) ? confirmarVisitaAcao : undefined}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {bloqueioRow && <p className="perfis-aviso" role="status">Agendamento indisponível enquanto o Food Truck estiver bloqueado.</p>}
    </div>
  );
}
