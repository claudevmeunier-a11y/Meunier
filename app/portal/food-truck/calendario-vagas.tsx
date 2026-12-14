import Link from 'next/link';
import { LIMITE_DIARIO, situacaoDoDia, type CategoriaFoodTruck } from '@/src/servicos/food_truck';

const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const CAPACIDADE_DIARIA = Object.values(LIMITE_DIARIO).reduce((t, n) => t + n, 0);

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const CLASSE: Record<string, string> = { livre: 'cal-livre', parcial: 'cal-parcial', lotado: 'cal-lotado', sem_visita: 'cal-inativo' };
const TEXTO: Record<string, string> = { livre: 'Vagas disponíveis', parcial: 'Algumas categorias lotadas', lotado: 'Lotado', sem_visita: 'Sem visita' };

export function CalendarioVagas({
  ano, mes, vagas, hoje, caminho = '/portal/food-truck', diaSelecionado = null,
}: {
  ano: number;
  mes: number;
  vagas: Record<string, Record<CategoriaFoodTruck, number>>;
  hoje: string;
  caminho?: string;
  diaSelecionado?: string | null;
}) {
  const primeiroDia = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const anterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`;
  const proximo = mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`;
  const mesDoLink = `${ano}-${String(mes).padStart(2, '0')}`;
  const celulas: (number | null)[] = [...Array(primeiroDia).fill(null), ...Array.from({ length: ultimo }, (_, i) => i + 1)];
  while (celulas.length % 7 !== 0) celulas.push(null);

  return (
    <div className="cal-vagas">
      <div className="cal-cabecalho">
        <Link className="cal-seta" href={`${caminho}?mes=${anterior}`} aria-label="Mês anterior">‹</Link>
        <h3>{NOMES_MES[mes - 1].replace(/^./, (c) => c.toUpperCase())} de {ano}</h3>
        <Link className="cal-seta" href={`${caminho}?mes=${proximo}`} aria-label="Próximo mês">›</Link>
      </div>
      <div className="cal-grade" role="grid" aria-label={`Vagas de ${NOMES_MES[mes - 1]} de ${ano}`}>
        {DIAS_SEMANA.map((d, i) => <div className="cal-semana" role="columnheader" key={d}><span className="cal-semana-curta">{d}</span><span className="cal-semana-longa">{NOMES_DIA[i]}</span></div>)}
        {celulas.map((dia, i) => {
          if (dia === null) return <div className="cal-vazio" key={`v${i}`} aria-hidden="true" />;
          const data = `${mesDoLink}-${String(dia).padStart(2, '0')}`;
          const v = vagas[data];
          const passado = data < hoje;
          const situacao = passado ? 'sem_visita' : situacaoDoDia(data, v);
          const total = v ? v.salgado + v.doce + v.livre : 0;
          const selecionado = diaSelecionado === data;
          const classes = `cal-dia ${CLASSE[situacao]}${selecionado ? ' cal-selecionado' : ''}${data === hoje ? ' cal-hoje' : ''}`;
          const rotulo = `${dia} de ${NOMES_MES[mes - 1]}: ${passado ? 'data passada' : TEXTO[situacao]}`;
          const conteudo = (
            <>
              <span className="cal-numero">{dia}</span>
              {!passado && situacao !== 'sem_visita' && <span className="cal-vagas-n">{total}/{CAPACIDADE_DIARIA}</span>}
              {situacao === 'sem_visita' && !passado && <span className="cal-vagas-n">Sem visita</span>}
            </>
          );
          if (passado) {
            return <div className={classes} role="gridcell" key={data} aria-label={rotulo}>{conteudo}</div>;
          }
          return (
            <Link
              className={classes}
              role="gridcell"
              key={data}
              href={`${caminho}?mes=${mesDoLink}&data=${data}`}
              aria-current={selecionado ? 'date' : undefined}
              aria-label={rotulo}
            >
              {conteudo}
            </Link>
          );
        })}
      </div>
      <ul className="cal-legenda" aria-label="Legenda">
        <li><span className="cal-cor cal-livre" aria-hidden="true" /> Disponível</li>
        <li><span className="cal-cor cal-parcial" aria-hidden="true" /> Parcial</li>
        <li><span className="cal-cor cal-lotado" aria-hidden="true" /> Lotado</li>
        <li><span className="cal-cor cal-inativo" aria-hidden="true" /> Sem visita</li>
      </ul>
      <p className="cal-info">Visitas das 18h às 22h · 2 salgados, 1 doce e 1 livre por dia</p>
    </div>
  );
}
