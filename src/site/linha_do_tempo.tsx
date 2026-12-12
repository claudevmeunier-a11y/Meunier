import type { Acompanhamento, StatusEtapa } from '@/src/servicos/acompanhamento';
import { BarraProgresso } from './barra_progresso';

const ROTULO: Record<StatusEtapa, string> = {
  concluido: 'Concluído',
  em_andamento: 'Em andamento',
  aguardando: 'Aguardando',
  pendencia: 'Pendência',
};
const SIMBOLO_SITUACAO: Record<Acompanhamento['situacao'], string> = {
  andamento: '…',
  concluido: '✓',
  pendencia: '!',
};

/** Trilha de etapas do processo: situação geral em destaque e uma linha por etapa, numerada. */
export function LinhaDoTempo({ acompanhamento }: { acompanhamento: Acompanhamento }) {
  const situacao = {
    andamento: { titulo: 'Sua análise está em andamento.', texto: 'Você só terá acesso à unidade após a aprovação. Avisaremos a cada mudança de etapa.' },
    concluido: { titulo: 'Processo concluído.', texto: 'Todas as etapas foram finalizadas.' },
    pendencia: { titulo: 'Há uma pendência que exige sua ação.', texto: 'Confira a etapa destacada abaixo.' },
  }[acompanhamento.situacao];
  return (
    <section aria-label="Acompanhamento do processo">
      <div className="trilha-situacao">
        <span className="trilha-situacao-icone" aria-hidden="true">{SIMBOLO_SITUACAO[acompanhamento.situacao]}</span>
        <div>
          <h2>{situacao.titulo}</h2>
          <p>{situacao.texto}</p>
        </div>
      </div>
      <BarraProgresso passos={acompanhamento.etapas.map((e) => ({ titulo: e.titulo, status: e.status }))} />
      <h2 style={{ fontSize: '1.3rem', color: 'var(--ds-verde-escuro)' }}>Etapas do processo</h2>
      <ol className="trilha">
        {acompanhamento.etapas.map((e, i) => (
          <li key={e.titulo} className={`trilha-item ${e.status}`} aria-current={e.status === 'em_andamento' ? 'step' : undefined}>
            <span className="trilha-numero" aria-hidden="true">{i + 1}</span>
            <span className="trilha-titulo">{e.titulo}</span>
            <span className={`status ${e.status === 'concluido' ? 'status-ok' : e.status === 'em_andamento' ? 'status-andamento' : e.status === 'pendencia' ? 'status-pendencia' : 'status-inicio'}`}>{ROTULO[e.status]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
