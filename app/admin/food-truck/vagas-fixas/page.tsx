import './vagas-fixas.css';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFichasAdmin } from '@/src/servicos/food_truck_admin';
import { DIAS_SEMANA, SEMANAS_A_FRENTE, listarVagasFixas } from '@/src/servicos/food_truck_vagas_fixas';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { lerParametros } from '@/src/servicos/food_truck_parametros';
import { confirmacaoEmailVagaFixaAcao, criarVagaFixaAcao, encerrarVagaFixaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Vagas fixas · Food Truck · Administração' };

const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para gerenciar as vagas fixas do Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const [vagas, fichas, par] = await Promise.all([listarVagasFixas(pool, ctx), listarFichasAdmin(pool, ctx), comOrganizacao(pool, ctx.organizacaoId, (c) => lerParametros(c, ctx.organizacaoId))]);
  // Sem horário próprio, vale a faixa da Parametrização (ex.: 18:00 às 22:00).
  const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
  const horarioPadrao = `${hh(par.horaInicio)} às ${hh(par.horaFim)}`;

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Vagas fixas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="vagas_fixas" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <p className="perfis-dica">Food trucks com frequência semanal ou quinzenal. A partir do início oficial definido na Parametrização, o sistema marca as visitas até 31 de dezembro do ano corrente; até lá, as próximas {SEMANAS_A_FRENTE} semanas. Se o fornecedor cancelar uma data, ela não é marcada de novo.</p>

      <section className="painel-cartao" aria-labelledby="vagas-ativas">
        <header className="painel-faixa"><h2 id="vagas-ativas">Vagas fixas ativas</h2></header>
        {vagas.length === 0 ? <p className="perfis-vazio">Nenhuma vaga fixa.</p> : (
          <div className="ft-tabela-rolagem"><table className="painel-tabela">
            <thead><tr><th scope="col">Dia</th><th scope="col">Food Truck</th><th scope="col">Vaga</th><th scope="col">Frequência</th><th scope="col">Horário</th><th scope="col">Confirmação por e-mail</th><th scope="col"><span className="sr-only">Ação</span></th></tr></thead>
            <tbody>
              {vagas.map((v) => (
                <tr key={v.id}>
                  <td data-rotulo="Dia"><strong>{DIAS_SEMANA[v.diaSemana]}</strong></td>
                  <td data-rotulo="Food Truck">{v.nome}</td>
                  <td data-rotulo="Vaga">{ROTULO[v.categoria]}</td>
                  <td data-rotulo="Frequência">{v.frequenciaSemanas === 2 ? "Quinzenal" : "Semanal"}{v.dataReferencia ? ` · ${v.dataReferencia.split("-").reverse().join("/")}` : ""}</td>
                  <td data-rotulo="Horário">{v.horaInicio ? `${v.horaInicio} às ${v.horaFim}` : horarioPadrao}</td>
                  <td data-rotulo="Confirmação por e-mail">
                    <form action={confirmacaoEmailVagaFixaAcao}>
                      <input type="hidden" name="id" value={v.id} />
                      <input type="hidden" name="ativa" value={v.confirmacaoEmail ? '0' : '1'} />
                      <button type="submit" className="vf-caixa" role="switch" aria-checked={v.confirmacaoEmail}
                        title={v.confirmacaoEmail ? 'Desligar a confirmação por e-mail' : 'Ligar a confirmação por e-mail'}>
                        <span aria-hidden="true">{v.confirmacaoEmail ? '☑' : '☐'}</span> {v.confirmacaoEmail ? 'Ligada' : 'Desligada'}
                      </button>
                    </form>
                  </td>
                  <td>
                    <form action={encerrarVagaFixaAcao}>
                      <input type="hidden" name="id" value={v.id} />
                      <BotaoConfirmar className="botao botao-perigo" mensagem={`Encerrar a vaga fixa de ${v.nome} (${DIAS_SEMANA[v.diaSemana]})? As visitas já marcadas continuam.`}>Encerrar</BotaoConfirmar>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className="painel-cartao" aria-labelledby="nova-vaga">
        <header className="painel-faixa"><h2 id="nova-vaga">Nova vaga fixa</h2></header>
        <form action={criarVagaFixaAcao} className="perfis-form">
          <label>Food truck
            <select name="usuario" required defaultValue="">
              <option value="" disabled>Selecione</option>
              {fichas.map((f) => <option key={f.usuarioId} value={f.usuarioId}>{f.nome}</option>)}
            </select>
          </label>
          <label>Dia da semana
            <select name="dia" required defaultValue="">
              <option value="" disabled>Selecione</option>
              {DIAS_SEMANA.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
            </select>
          </label>
          <label>Vaga
            <select name="categoria" required defaultValue="">
              <option value="" disabled>Selecione</option>
              <option value="salgado">Salgado</option><option value="doce">Doce</option><option value="livre">Diversos</option>
            </select>
          </label>
          <label>Frequência<select name="frequencia" defaultValue="1"><option value="1">Semanal</option><option value="2">Quinzenal</option></select></label>
          <label>Data de referência (obrigatória para quinzenal)<input type="date" name="referencia" /></label>
          <label>Início (opcional)<input type="time" name="inicio" /></label>
          <label>Fim (opcional)<input type="time" name="fim" /></label>
          <label className="vf-check"><input type="checkbox" name="confirmacao_email" /> Enviar confirmação de presença por e-mail (só se o fornecedor pedir)</label>
          <button className="botao" type="submit">Criar vaga fixa</button>
        </form>
      </section>
    </div>
  );
}
