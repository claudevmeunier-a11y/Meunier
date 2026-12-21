import Link from 'next/link';
import { agendarAcao } from './acoes';
import { BotaoEnviar } from './acao-confirmada';
import { textoHorario, type ParametrosFoodTruck } from '@/src/servicos/food_truck_parametros';
import { situacaoDoDia, type AgendaDoDia, type CategoriaFoodTruck } from '@/src/servicos/food_truck';

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NOMES_DIA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const ROTULO_CATEGORIA: Record<CategoriaFoodTruck, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };
const CAMINHO = '/portal/food-truck';

export function AgendaMes({
  ano, mes, vagas, agenda, hoje, diaSelecionado, bloqueado = false, parametros,
}: {
  parametros: ParametrosFoodTruck;
  ano: number;
  mes: number;
  vagas: Record<string, Record<CategoriaFoodTruck, number>>;
  agenda: AgendaDoDia[];
  hoje: string;
  diaSelecionado: string | null;
  /** Fornecedor bloqueado por faltas: não oferece agendamento no dia. */
  bloqueado?: boolean;
}) {
  const primeiroDia = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const anterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`;
  const proximo = mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`;
  const celulas: (number | null)[] = [...Array(primeiroDia).fill(null), ...Array.from({ length: ultimo }, (_, i) => i + 1)];
  while (celulas.length % 7 !== 0) celulas.push(null);
  const mesDoLink = `${ano}-${String(mes).padStart(2, '0')}`;
  const detalhe = diaSelecionado ? montarDetalhe(diaSelecionado, vagas, agenda, hoje, parametros) : null;

  return (
    <div className="ft-agenda">
      <div className="ft-mes-cabecalho">
        <Link className="ft-mes-seta" href={`${CAMINHO}?mes=${anterior}`} aria-label="Mês anterior">‹</Link>
        <h3>{NOMES_MES[mes - 1].replace(/^./, (c) => c.toUpperCase())} de {ano}</h3>
        <Link className="ft-mes-seta" href={`${CAMINHO}?mes=${proximo}`} aria-label="Próximo mês">›</Link>
      </div>

      <div className="ft-grade" role="grid" aria-label={`Agenda de ${NOMES_MES[mes - 1]} de ${ano}`}>
        {DIAS_SEMANA.map((d) => <div className="ft-semana" role="columnheader" key={d}>{d}</div>)}
        {celulas.map((dia, i) => {
          if (dia === null) return <div className="ft-vazio" key={`v${i}`} aria-hidden="true" />;
          const data = `${mesDoLink}-${String(dia).padStart(2, '0')}`;
          const passado = data < hoje;
          const doDia = agenda.filter((a) => a.data === data);
          const minha = doDia.some((a) => a.minha);
          const situacao = passado ? 'passado' : situacaoDoDia(vagas[data]!, parametros);
          const cor = minha ? 'ft-minha' : doDia.length > 0 ? 'ft-com-food' : situacao === 'livre' || situacao === 'parcial' ? 'ft-livre' : 'ft-indisponivel';
          const selecionado = diaSelecionado === data;
          return (
            <Link
              key={data}
              href={`${CAMINHO}?mes=${mesDoLink}&dia=${data}`}
              className={`ft-dia ${cor}${data === hoje ? ' ft-hoje' : ''}${selecionado ? ' ft-selecionado' : ''}`}
              role="gridcell"
              aria-current={selecionado ? 'date' : undefined}
              aria-label={`${dia} de ${NOMES_MES[mes - 1]}${minha ? ', sua visita' : ''}`}
            >
              {dia}
            </Link>
          );
        })}
      </div>

      <ul className="ft-legenda" aria-label="Legenda">
        <li><span className="ft-bolinha ft-livre" aria-hidden="true" /> Disponível</li>
        <li><span className="ft-bolinha ft-com-food" aria-hidden="true" /> Com food truck</li>
        <li><span className="ft-bolinha ft-minha" aria-hidden="true" /> Minha visita</li>
        <li><span className="ft-bolinha ft-indisponivel" aria-hidden="true" /> Indisponível</li>
        <li><span className="ft-bolinha ft-hoje-bolinha" aria-hidden="true" /> Hoje</li>
      </ul>

      {detalhe && (
        <section className="ft-detalhe" aria-labelledby="ft-detalhe-titulo">
          <header className="ft-detalhe-cabecalho">
            <span id="ft-detalhe-titulo">{detalhe.titulo}</span>
          </header>
          <p className="ft-detalhe-rotulo">Food trucks neste dia · das {textoHorario(parametros)}</p>
          {detalhe.trucks.length === 0 && <p className="ft-detalhe-vazio">Nenhum food truck marcado.</p>}
          {detalhe.trucks.map((t, i) => (
            <div className={`ft-item${t.minha ? ' ft-item-minha' : ''}`} key={i}>
              <span className="ft-item-nome">{t.nome}</span>
              <span className="ft-item-faixa">{ROTULO_CATEGORIA[t.categoria]}{t.minha ? ' · sua visita' : ''}</span>
            </div>
          ))}
          {detalhe.vagas && (
            <p className="ft-detalhe-vagas">Vagas: salgado {detalhe.vagas.salgado} · doce {detalhe.vagas.doce} · diversos {detalhe.vagas.livre}</p>
          )}
          {detalhe.mensagem && <p className="ft-detalhe-vazio">{detalhe.mensagem}</p>}
          {detalhe.podeAgendar && !bloqueado && diaSelecionado && (
            <form action={agendarAcao} className="ft-confirmar-dia">
              <input type="hidden" name="data" value={diaSelecionado} />
              <p className="ft-confirmar-resumo">{diaSelecionado.split('-').reverse().join('/')} · {textoHorario(parametros)}</p>
              <BotaoEnviar rotulo="Confirmar agendamento" />
            </form>
          )}
        </section>
      )}
    </div>
  );
}

/** O dia aceita agendamento: não passou e tem alguma vaga. */
export function diaAceitaAgendamento(data: string, vagas: Record<string, Record<CategoriaFoodTruck, number>>, hoje: string, parametros: ParametrosFoodTruck): boolean {
  return data >= hoje && situacaoDoDia(vagas[data]!, parametros) !== 'lotado';
}

function montarDetalhe(data: string, vagas: Record<string, Record<CategoriaFoodTruck, number>>, agenda: AgendaDoDia[], hoje: string, parametros: ParametrosFoodTruck) {
  const d = new Date(`${data}T00:00:00Z`);
  const titulo = `${NOMES_DIA[d.getUTCDay()]}, ${d.getUTCDate()} de ${NOMES_MES[d.getUTCMonth()]}`;
  const trucks = agenda.filter((a) => a.data === data);
  if (data < hoje) return { titulo, trucks, vagas: null, mensagem: 'Data passada.', podeAgendar: false };
  const v = vagas[data];
  const situacao = situacaoDoDia(v!, parametros);
  return { titulo, trucks, vagas: v, mensagem: situacao === 'lotado' ? 'Este dia está lotado.' : null, podeAgendar: diaAceitaAgendamento(data, vagas, hoje, parametros) };
}
