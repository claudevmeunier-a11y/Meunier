import { nomeDeBoasVindas } from '@/src/identidade/nomes';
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

  const pessoa = await pool.query('SELECT nome, apelido FROM identidade.usuarios WHERE id = $1', [sessao.ctx.usuarioId]);
  const primeiroNome = nomeDeBoasVindas(pessoa.rows[0]?.nome as string | undefined, pessoa.rows[0]?.apelido as string | undefined);
  const saudacao = primeiroNome ? `Olá, ${primeiroNome}!` : 'Olá!';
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
      {bloqueioRow && <p role="alert" className="perfis-aviso perfis-aviso-erro">Seu Food Truck está bloqueado para novas visitas até {String(bloqueioRow.ate).split('-').reverse().join('/')}, por faltas.</p>}
    </>
  );

  if (!ficha) {
    return (
      <div className="perfis-tela">
        <div className="perfis-titulo">
          <h1>Food Truck</h1>
          <span className="perfis-titulo-linha" aria-hidden="true" />
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
        </div>
        <p className="inicio-saudacao">{saudacao}</p>
        {avisos}
        <section className="perfis-bloco portal-bloco" aria-labelledby="cadastro">
          <header className="perfis-faixa">
            <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
            <h2 id="cadastro">Cadastro do Food Truck</h2>
          </header>
          <div className="perfis-corpo">
            <p><small>Preencha uma vez. Depois, você marca as visitas pelo menu.</small></p>
            <FormularioFicha temRegulamento={Boolean(regulamento)} />
          </div>
        </section>
      </div>
    );
  }

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const visitas = await minhasVisitas(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, hoje);
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesValido = /^\d{4}-\d{2}$/.test(mesParam ?? '') && Number(mesParam!.slice(5)) >= 1 && Number(mesParam!.slice(5)) <= 12;
  const ano = mesValido ? Number(mesParam!.slice(0, 4)) : anoAtual;
  const mes = mesValido ? Number(mesParam!.slice(5)) : mesAtual;
  const vagas = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const agenda = await agendaDoMes(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, ano, mes);
  const diaValido = /^\d{4}-\d{2}-\d{2}$/.test(diaParam ?? '') && diaParam!.startsWith(`${ano}-${String(mes).padStart(2, '0')}`) ? diaParam! : null;

  return (
    <div className="perfis-tela portal-tela">
      <div className="perfis-titulo">
        <h1>{ficha.nome}</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></svg>
      </div>
      {regulamento && <p><a href="/portal/regulamento/food_truck" target="_blank" rel="noopener">Ler o regulamento do Food Truck (PDF)</a></p>}
      <p className="inicio-saudacao">{saudacao}</p>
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
          <ul className="perfis-lista">
            {visitas.map((v) => (
              <li className="ft-linha" key={v.id}>
                <span className="ft-linha-texto">
                  <strong>{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong> · {ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria} · 18h às 22h
                </span>
                <form action={cancelarVisitaAcao}>
                  <input type="hidden" name="id" value={v.id} />
                  <button className="botao botao-perigo" type="submit">Cancelar</button>
                </form>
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
    </div>
  );
}
