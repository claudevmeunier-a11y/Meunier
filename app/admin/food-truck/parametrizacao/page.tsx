import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { OPCOES_PARAMETROS, capacidadeDiaria, parametrosFoodTruck, textoHorario, textoRegraFaltas } from '@/src/servicos/food_truck_parametros';
import { enviarEmailTesteAcao, salvarParametrosAcao } from './acoes';
import { emailDoUsuario } from '@/src/identidade/servico';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { salvarConfigFilaAcao } from '../fila/acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Parametrização · Food Truck · Administração' };

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const vagas = (n: number) => (n === 0 ? 'Nenhuma' : plural(n, 'vaga', 'vagas'));
const visitas = (n: number) => plural(n, 'visita', 'visitas');
const meses = (n: number) => plural(n, 'mês', 'meses');
const hora = (n: number) => `${n}h`;

function Caixa({ rotulo, nome, valor, opcoes, texto }: { rotulo: string; nome: string; valor: number; opcoes: readonly number[]; texto: (n: number) => string }) {
  return (
    <label>{rotulo}
      <select name={nome} defaultValue={valor} key={`${nome}-${valor}`}>{opcoes.map((o) => <option key={o} value={o}>{texto(o)}</option>)}</select>
    </label>
  );
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para a parametrização do Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const emailConta = await emailDoUsuario(obterPool(), ctx.usuarioId).catch(() => null);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const { config } = await painelFilaAdmin(pool, ctx, hoje);
  const p = await parametrosFoodTruck(pool, ctx.organizacaoId);
  const podeEditar = permissoes.has('food_truck.gerenciar');

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Parametrização</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="parametrizacao" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="painel-cartao" aria-labelledby="regras-sistema">
        <header className="painel-faixa"><h2 id="regras-sistema">Regras de agendamento</h2></header>
        <div className="ft-central-corpo">
          {podeEditar ? (
            <form action={salvarParametrosAcao} className="ft-param-form">
              <fieldset>
                <legend>Vagas por dia</legend>
                <div className="ft-param-linha">
                  <Caixa rotulo="Salgados" nome="vagasSalgado" valor={p.vagas.salgado} opcoes={OPCOES_PARAMETROS.vagas} texto={vagas} />
                  <Caixa rotulo="Doces" nome="vagasDoce" valor={p.vagas.doce} opcoes={OPCOES_PARAMETROS.vagas} texto={vagas} />
                  <Caixa rotulo="Diversos" nome="vagasLivre" valor={p.vagas.livre} opcoes={OPCOES_PARAMETROS.vagas} texto={vagas} />
                </div>
              </fieldset>
              <fieldset>
                <legend>Faixa de horário permitida (o fornecedor escolhe o dele na ficha)</legend>
                <div className="ft-param-linha">
                  <Caixa rotulo="Início" nome="horaInicio" valor={p.horaInicio} opcoes={OPCOES_PARAMETROS.horaInicio} texto={hora} />
                  <Caixa rotulo="Fim" nome="horaFim" valor={p.horaFim} opcoes={OPCOES_PARAMETROS.horaFim} texto={hora} />
                  <Caixa rotulo="Confirmar ou cancelar até" nome="horaLimite" valor={p.horaLimite} opcoes={OPCOES_PARAMETROS.horaLimite} texto={(n) => `${n}h do dia da visita`} />
                  <label>Confirmação de presença vale a partir de<input type="date" name="confirmacaoDesde" defaultValue={p.confirmacaoDesde ?? ''} /></label>
                </div>
                <p className="ft-param-nota">Antes desta data não há lembrete, falta automática nem falta pendente. Em branco: vale sempre.</p>
              </fieldset>
              <fieldset>
                <legend>Início oficial das regras de agenda</legend>
                <label>Data de entrada em vigor<input type="date" name="regrasOficiaisDesde" defaultValue={p.regrasOficiaisDesde ?? ''} /></label>
                <p className="ft-param-nota">Em branco: regras novas desativadas. A partir da data definida, fixos são agendados pela administração até 31 de dezembro do ano corrente; avulsos podem agendar nos próximos 30 dias. Visitas existentes serão preservadas.</p>
              </fieldset>
              <fieldset>
                <legend>Limites por fornecedor avulso</legend>
                <div className="ft-param-linha">
                  <Caixa rotulo="Por semana (domingo a sábado)" nome="visitasSemana" valor={p.visitasSemana} opcoes={OPCOES_PARAMETROS.visitasSemana} texto={visitas} />
                  <Caixa rotulo="Por mês" nome="visitasMes" valor={p.visitasMes} opcoes={OPCOES_PARAMETROS.visitasMes} texto={visitas} />
                </div>
                <p className="ft-param-nota">Visitas canceladas não contam. Após o início oficial, fixos semanais podem ter cinco ocorrências no mês.</p>
              </fieldset>
              <fieldset>
                <legend>Faltas: tempo sem novos agendamentos</legend>
                <div className="ft-param-linha">
                  <Caixa rotulo="1ª falta" nome="meses1" valor={p.mesesBloqueio[0]} opcoes={OPCOES_PARAMETROS.meses} texto={meses} />
                  <Caixa rotulo="2ª falta" nome="meses2" valor={p.mesesBloqueio[1]} opcoes={OPCOES_PARAMETROS.meses} texto={meses} />
                  <Caixa rotulo="3ª falta em diante" nome="meses3" valor={p.mesesBloqueio[2]} opcoes={OPCOES_PARAMETROS.meses} texto={meses} />
                </div>
                <Caixa rotulo="Cancelar as visitas já marcadas no período" nome="cancelaApartir" valor={p.cancelaApartir} opcoes={OPCOES_PARAMETROS.cancelaApartir} texto={(n) => (n === 0 ? 'Nunca' : `A partir da ${n}ª falta`)} />
              </fieldset>
              <p className="ft-param-nota">As mudanças valem assim que salvas e ficam na auditoria. Bloqueios já aplicados não mudam. Se alterar as regras de falta, atualize também o regulamento em PDF, em Configurações.</p>
              <button className="botao" type="submit">Salvar regras</button>
            </form>
          ) : (
            <>
              <p className="ft-param-nota">Só a administração do Food Truck altera estas regras.</p>
              <dl className="ft-central-dados">
                <div><dt>Capacidade diária</dt><dd>{plural(capacidadeDiaria(p), 'vaga', 'vagas')}: {plural(p.vagas.salgado, 'salgado', 'salgados')}, {plural(p.vagas.doce, 'doce', 'doces')} e {p.vagas.livre} da categoria Diversos</dd></div>
                <div><dt>Faixa de horário permitida</dt><dd>{textoHorario(p)} (cada fornecedor escolhe o seu dentro dela, na ficha)</dd></div>
                <div><dt>Início oficial das regras de agenda</dt><dd>{p.regrasOficiaisDesde ? p.regrasOficiaisDesde.split('-').reverse().join('/') : 'Não definido'}</dd></div>
                <div><dt>Limites por fornecedor avulso</dt><dd>{plural(p.visitasSemana, 'visita', 'visitas')} por semana (domingo a sábado) e até {p.visitasMes} por mês; canceladas não contam</dd></div>
                <div><dt>Confirmação e cancelamento</dt><dd>Até as {p.horaLimite}h do dia da visita{p.confirmacaoDesde ? `, a partir de ${p.confirmacaoDesde.split('-').reverse().join('/')}` : ''}</dd></div>
                <div className="ft-dado-largo"><dt>Faltas e penalidades</dt><dd>{textoRegraFaltas(p)}</dd></div>
              </dl>
            </>
          )}
        </div>
      </section>

      <section className="painel-cartao" aria-labelledby="config-fila">
        <header className="painel-faixa"><h2 id="config-fila">Fila de espera, prazos e notificações</h2></header>
        <div className="ft-central-corpo">
          <p className="perfis-aviso"><strong>Parâmetros provisórios:</strong> os valores abaixo aguardam aprovação administrativa. Cada alteração fica registrada na trilha de auditoria.</p>
          <form action={salvarConfigFilaAcao} className="ft-param-form">
            <fieldset>
              <legend>Fila de espera</legend>
              <label className="ft-param-check"><input type="checkbox" name="ativa" defaultChecked={config.ativa} /> Fila de espera ativa</label>
              <label>Máximo de inscritos por fila (vazio = sem limite)<input name="maxPorFila" type="number" min={1} max={500} defaultValue={config.maxPorFila ?? ''} /></label>
              <label>Horário limite para entrar na fila no mesmo dia (vazio = sem limite)<input name="horarioLimite" type="time" defaultValue={config.horarioLimite ?? ''} /></label>
            </fieldset>
            <fieldset>
              <legend>Prazos de confirmação</legend>
              <label>Prazo para confirmar a vaga liberada (minutos)<input name="prazoMinutos" type="number" min={15} max={1440} required defaultValue={config.prazoMinutos} /></label>
              <label>Antecedência limite para convocação (horas antes da visita)<input name="antecedenciaHoras" type="number" min={0} max={720} required defaultValue={config.antecedenciaHoras} /></label>
            </fieldset>
            <fieldset>
              <legend>Notificações</legend>
              <label className="ft-param-check"><input type="checkbox" name="canalEmail" defaultChecked={config.canalEmail} /> Avisar por e-mail</label>
            </fieldset>
            <button className="botao" type="submit">Salvar parâmetros</button>
          </form>
        </div>
      </section>

      <section className="painel-cartao" aria-labelledby="email-teste">
        <header className="painel-faixa"><h2 id="email-teste">E-mail de teste</h2></header>
        <div className="ft-central-corpo">
          <p className="ft-param-nota">Envia o lembrete de confirmação da visita (o mesmo das 10h) pelo canal de e-mail do sistema, com o remetente oficial configurado. Não cria nem altera agendamentos.</p>
          <form action={enviarEmailTesteAcao} className="ft-email-teste">
            <label>Enviar para<input name="para" type="email" required maxLength={200} defaultValue={emailConta ?? ''} /></label>
            <button className="botao" type="submit">Enviar e-mail de teste</button>
          </form>
        </div>
      </section>
    </div>
  );
}
