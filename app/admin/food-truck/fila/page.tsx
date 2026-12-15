import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { ROTULO_TIPO_MOVIMENTO } from './rotulos';
import { cancelarInscricaoFilaAcao, encerrarFilaAcao, salvarConfigFilaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fila de espera · Food Truck · Administração' };

const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre' };
const ROTULO_ESTADO: Record<string, string> = { aguardando: 'Aguardando disponibilidade', convocada: 'Vaga liberada · aguardando confirmação' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para gerenciar a fila do Food Truck.</p>;
  const { ok, erro } = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const { config, resumos, inscricoes, historico } = await painelFilaAdmin(pool, ctx, hoje);

  return (
    <div className="perfis-tela ft-compacto ft-campos">
      <div className="perfis-titulo">
        <h1>Fila de espera · Food Truck</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual="fila" />
      <p className="perfis-aviso"><strong>Parâmetros provisórios:</strong> os valores abaixo aguardam aprovação administrativa.</p>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco" aria-labelledby="config-fila">
        <header className="perfis-faixa"><h2 id="config-fila">Parametrização</h2></header>
        <div className="perfis-corpo">
          <form action={salvarConfigFilaAcao} className="ft-fila-config">
            <label><input type="checkbox" name="ativa" defaultChecked={config.ativa} /> Fila de espera ativa</label>
            <label>Máximo de inscritos por fila (vazio = sem limite)<input name="maxPorFila" type="number" min={1} max={500} defaultValue={config.maxPorFila ?? ''} /></label>
            <label>Prazo para confirmar a vaga (minutos)<input name="prazoMinutos" type="number" min={15} max={1440} required defaultValue={config.prazoMinutos} /></label>
            <label>Antecedência limite para convocação (horas antes da visita)<input name="antecedenciaHoras" type="number" min={0} max={720} required defaultValue={config.antecedenciaHoras} /></label>
            <label>Horário limite para entrar na fila no mesmo dia (vazio = sem limite)<input name="horarioLimite" type="time" defaultValue={config.horarioLimite ?? ''} /></label>
            <label><input type="checkbox" name="canalEmail" defaultChecked={config.canalEmail} /> Avisar por e-mail</label>
            <button className="botao" type="submit">Salvar parâmetros</button>
          </form>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="filas-fila">
        <header className="perfis-faixa"><h2 id="filas-fila">Filas por data e categoria</h2></header>
        <div className="perfis-corpo">
          {resumos.length === 0 && <p className="perfis-vazio">Nenhuma inscrição a partir de hoje.</p>}
          <ul className="perfis-lista">
            {resumos.map((r) => (
              <li key={`${r.data}-${r.categoria}`} className="perfis-linha">
                <strong>{r.data.split('-').reverse().join('/')} · {ROTULO[r.categoria]}</strong>
                <span>Aguardando {r.aguardando} · Convocadas {r.convocadas} · Aceitas {r.aceitas} · Recusadas {r.recusadas} · Expiradas {r.expiradas} · Desistências {r.desistencias} · Encerradas {r.encerradas}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="ativas-fila">
        <header className="perfis-faixa"><h2 id="ativas-fila">Inscrições ativas (ordem cronológica)</h2></header>
        <div className="perfis-corpo">
          {inscricoes.length === 0 && <p className="perfis-vazio">Nenhuma inscrição ativa.</p>}
          {inscricoes.map((i) => (
            <form key={i.id} action={cancelarInscricaoFilaAcao} className="ft-fila-linha">
              <input type="hidden" name="id" value={i.id} />
              <span><strong>{i.data.split('-').reverse().join('/')} · {ROTULO[i.categoria]}</strong> · {i.protocolo}</span>
              <span>{i.posicao !== null ? `${i.posicao}ª posição` : 'Vaga reservada'} · {ROTULO_ESTADO[i.estado]}{i.prazo ? ` · até ${i.prazo}` : ''}</span>
              <label>Justificativa para cancelar<input name="justificativa" required minLength={10} maxLength={500} /></label>
              <button className="botao" type="submit">Cancelar inscrição</button>
            </form>
          ))}
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="encerrar-fila">
        <header className="perfis-faixa"><h2 id="encerrar-fila">Encerrar fila</h2></header>
        <div className="perfis-corpo">
          <form action={encerrarFilaAcao} className="ft-fila-config">
            <label>Data<input name="data" type="date" required min={hoje} /></label>
            <label>Categoria
              <select name="categoria" required>
                <option value="salgado">Salgado</option>
                <option value="doce">Doce</option>
                <option value="livre">Livre</option>
              </select>
            </label>
            <label>Justificativa<textarea name="justificativa" required minLength={10} maxLength={500} /></label>
            <button className="botao" type="submit">Encerrar fila desta data e categoria</button>
          </form>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="historico-fila">
        <header className="perfis-faixa"><h2 id="historico-fila">Histórico de movimentações (últimas 100)</h2></header>
        <div className="perfis-corpo">
          {historico.length === 0 && <p className="perfis-vazio">Nenhuma movimentação registrada.</p>}
          <ul className="perfis-lista">
            {historico.map((h, i) => (
              <li key={i} className="perfis-linha">
                <strong>{h.criadoEm}</strong>
                <span>{ROTULO_TIPO_MOVIMENTO[h.tipo] ?? h.tipo} · {h.data.split('-').reverse().join('/')} · {ROTULO[h.categoria]}{h.protocolo ? ` · ${h.protocolo}` : ''}{h.detalhe ? ` · ${h.detalhe}` : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
