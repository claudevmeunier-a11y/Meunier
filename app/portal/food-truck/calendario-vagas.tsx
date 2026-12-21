import Link from 'next/link';
import { type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import type { ParametrosFoodTruck } from '@/src/servicos/food_truck_parametros';

const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const CATEGORIAS: { chave: CategoriaFoodTruck; nome: string; classe: string }[] = [
  { chave: 'salgado', nome: 'salgado', classe: 'cal-ponto-salgado' },
  { chave: 'doce', nome: 'doce', classe: 'cal-ponto-doce' },
  { chave: 'livre', nome: 'categoria Diversos', classe: 'cal-ponto-diversa' },
];

function BolinhasVagas({ vagas }: { vagas: Record<CategoriaFoodTruck, number> | undefined }) {
  if (!vagas) return null;
  return <span className="cal-pontos" aria-hidden="true">
    {CATEGORIAS.flatMap(({ chave, classe }) =>
      Array.from({ length: Math.max(0, vagas[chave] ?? 0) }, (_, i) =>
        <span className={`cal-ponto ${classe}`} key={`${chave}-${i}`} />))}
  </span>;
}

function descricaoVagas(vagas: Record<CategoriaFoodTruck, number> | undefined): string {
  const partes = CATEGORIAS.filter(({ chave }) => (vagas?.[chave] ?? 0) > 0)
    .map(({ chave, nome }) => `${vagas![chave]} ${vagas![chave] === 1 ? 'vaga' : 'vagas'} de ${nome}`);
  return partes.length ? partes.join(', ') : 'sem vagas disponíveis';
}

type EstadoMinhaVisita = 'agendada' | 'confirmada';

function MarcaVisita({ estado }: { estado: EstadoMinhaVisita }) {
  const confirmada = estado === 'confirmada';
  return <svg className="cal-visita-estado" width="13" height="13" viewBox="0 0 20 20" aria-hidden="true" style={{ flexShrink: 0 }}>
    <circle cx="10" cy="10" r="9" fill={confirmada ? '#247844' : '#b57e19'} />
    {confirmada
      ? <path d="m5.7 10 2.8 2.8 5.8-5.8" stroke="white" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      : <path d="M10 5.4v4.7l3.1 1.8" stroke="white" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>;
}

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function CalendarioVagas({
  ano, mes, vagas, hoje, caminho = '/portal/food-truck', diaSelecionado = null, minhasVisitas,
}: {
  parametros: ParametrosFoodTruck;
  ano: number;
  mes: number;
  vagas: Record<string, Record<CategoriaFoodTruck, number>>;
  hoje: string;
  caminho?: string;
  diaSelecionado?: string | null;
  /** Datas com visita do próprio fornecedor (indicador de visita). Omitido na Administração. */
  minhasVisitas?: { data: string; estado: EstadoMinhaVisita }[];
}) {
  const minhas = new Map((minhasVisitas ?? []).map((v) => [v.data, v.estado]));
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
          const temVagas = CATEGORIAS.some(({ chave }) => (v?.[chave] ?? 0) > 0);
          const selecionado = !passado && diaSelecionado === data;
          const selecaoFornecedor = selecionado && minhasVisitas !== undefined;
          const minha = minhas.get(data);
          const classes = `cal-dia cal-dia-neutro${selecionado ? ' cal-selecionado' : ''}${selecaoFornecedor ? ' cal-selecao-fornecedor' : ''}${data === hoje ? ' cal-hoje' : ''}${minha ? ' cal-minha' : ''}${passado ? ' cal-passado' : ''}`;
          const rotulo = `${dia} de ${NOMES_MES[mes - 1]}: ${passado ? 'data passada' : descricaoVagas(v)}${minha === 'confirmada' ? ', minha visita confirmada' : minha === 'agendada' ? ', minha visita aguardando confirmação' : ''}`;
          const conteudo = (
            <>
              <span className="cal-dia-identidade">
                <span className="cal-numero">{dia}</span>
                {minha && <MarcaVisita estado={minha} />}
              </span>
              {!passado && temVagas && <BolinhasVagas vagas={v} />}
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
        <li><span className="cal-ponto cal-ponto-salgado" aria-hidden="true" /> Salgado</li>
        <li><span className="cal-ponto cal-ponto-doce" aria-hidden="true" /> Doce</li>
        <li><span className="cal-ponto cal-ponto-diversa" aria-hidden="true" /> Diversos</li>
        {minhasVisitas && <><li><MarcaVisita estado="agendada" /> Aguardando confirmação</li><li><MarcaVisita estado="confirmada" /> Minha visita confirmada</li></>}
      </ul>

    </div>
  );
}
