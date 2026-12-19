import Link from 'next/link';
import { situacaoDoDia, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import type { ParametrosFoodTruck } from '@/src/servicos/food_truck_parametros';

const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ROTULO_CAT: Record<CategoriaFoodTruck, string> = { salgado: 'salgado', doce: 'doce', livre: 'livre' };

/** Monta texto de vagas disponíveis por categoria, ex: "1 salgado, 1 doce". Se nenhuma vaga, retorna null. */
function textoVagas(v: Record<CategoriaFoodTruck, number> | undefined): string | null {
  if (!v) return null;
  const partes: string[] = [];
  for (const c of ['salgado', 'doce', 'livre'] as CategoriaFoodTruck[]) {
    if (v[c] > 0) partes.push(`${v[c]} ${ROTULO_CAT[c]}`);
  }
  return partes.length > 0 ? partes.join(', ') : null;
}

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const CLASSE: Record<string, string> = { livre: 'cal-livre', parcial: 'cal-parcial', lotado: 'cal-lotado', sem_visita: 'cal-inativo' };
const TEXTO: Record<string, string> = { livre: 'Vagas disponíveis', parcial: 'Parcialmente ocupado', lotado: 'Lotado', sem_visita: 'Indisponível' };

export function CalendarioVagas({
  ano, mes, vagas, hoje, caminho = '/portal/food-truck', diaSelecionado = null, minhasDatas, parametros,
}: {
  parametros: ParametrosFoodTruck;
  ano: number;
  mes: number;
  vagas: Record<string, Record<CategoriaFoodTruck, number>>;
  hoje: string;
  caminho?: string;
  diaSelecionado?: string | null;
  /** Datas com visita do próprio fornecedor (indicador dourado). Omitido na Administração. */
  minhasDatas?: string[];
}) {
  const minhas = new Set(minhasDatas ?? []);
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
          const situacao = passado ? 'sem_visita' : situacaoDoDia(v!, parametros);
          const total = v ? v.salgado + v.doce + v.livre : 0;
          const selecionado = diaSelecionado === data;
          const minha = minhas.has(data);
          const classes = `cal-dia ${CLASSE[situacao]}${selecionado ? ' cal-selecionado' : ''}${data === hoje ? ' cal-hoje' : ''}${minha ? ' cal-minha' : ''}`;
          const rotulo = `${dia} de ${NOMES_MES[mes - 1]}: ${passado ? 'data passada' : TEXTO[situacao]}${minha ? ', minha visita' : ''}`;
          const descVagas = !passado && situacao !== 'sem_visita' && total > 0 ? textoVagas(v) : null;
          const conteudo = (
            <>
              <span className="cal-numero">{dia}</span>{minha && <span className="cal-minha-marca" aria-hidden="true" />}
              {descVagas && <span className="cal-vagas-n">{descVagas}</span>}
              {situacao === 'sem_visita' && !passado && <span className="cal-vagas-n">Indisponível</span>}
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
        <li><span className="cal-cor cal-inativo" aria-hidden="true" /> Indisponível</li>
        {minhasDatas && <li><span className="cal-cor cal-cor-minha" aria-hidden="true" /> Minha visita</li>}
        <li><span className="cal-cor cal-cor-hoje" aria-hidden="true" /> Hoje</li>
      </ul>

    </div>
  );
}
