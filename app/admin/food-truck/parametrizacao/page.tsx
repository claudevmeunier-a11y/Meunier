import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { LIMITE_DIARIO, LIMITE_VISITAS_MES } from '@/src/servicos/food_truck';
import { HORA_LIMITE_CONFIRMACAO } from '@/src/servicos/food_truck_automacao';
import { FALTAS_PARA_BLOQUEIO, MESES_DE_BLOQUEIO } from '@/src/servicos/food_truck_faltas';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { salvarConfigFilaAcao } from '../fila/acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Parametrização · Food Truck · Administração' };

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para a parametrização do Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const { config } = await painelFilaAdmin(pool, ctx, hoje);
  const total = LIMITE_DIARIO.salgado + LIMITE_DIARIO.doce + LIMITE_DIARIO.livre;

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
          <p className="ft-param-nota">Regras vigentes definidas no sistema. Alterações exigem aprovação e uma nova versão do sistema.</p>
          <dl className="ft-central-dados">
            <div><dt>Capacidade diária</dt><dd>{plural(total, 'vaga', 'vagas')} por dia</dd></div>
            <div><dt>Categorias</dt><dd>{plural(LIMITE_DIARIO.salgado, 'salgado', 'salgados')}, {plural(LIMITE_DIARIO.doce, 'doce', 'doces')} e {LIMITE_DIARIO.livre} livre</dd></div>
            <div><dt>Horário de funcionamento</dt><dd>18h às 22h</dd></div>
            <div><dt>Limites por fornecedor</dt><dd>1 visita por semana (domingo a sábado) e até {LIMITE_VISITAS_MES} por mês; visitas canceladas não contam</dd></div>
            <div><dt>Confirmação e cancelamento</dt><dd>Até as {HORA_LIMITE_CONFIRMACAO}h do dia da visita</dd></div>
            <div><dt>Faltas e penalidades</dt><dd>A cada {FALTAS_PARA_BLOQUEIO} faltas, bloqueio de {MESES_DE_BLOQUEIO.join(', ')} meses (progressivo)</dd></div>
          </dl>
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
    </div>
  );
}
