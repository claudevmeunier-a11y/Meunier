import type { Acompanhamento, StatusEtapa } from '@/src/servicos/acompanhamento';

const CLASSE: Record<StatusEtapa, string> = {
  concluido: 'status status-ok',
  em_andamento: 'status status-andamento',
  aguardando: 'status status-inicio',
  pendencia: 'status status-pendencia',
};
const ROTULO: Record<StatusEtapa, string> = {
  concluido: 'Concluído',
  em_andamento: 'Em andamento',
  aguardando: 'Aguardando',
  pendencia: 'Pendência',
};

/** Linha do tempo padrão do processo, com status em texto e cartão de situação geral. */
export function LinhaDoTempo({ acompanhamento }: { acompanhamento: Acompanhamento }) {
  const cartao = {
    andamento: { titulo: 'Sua análise está em andamento.', classe: 'aviso' },
    concluido: { titulo: 'Processo concluído.', classe: 'status-ok' },
    pendencia: { titulo: 'Há uma pendência que exige sua ação.', classe: 'status-pendencia' },
  }[acompanhamento.situacao];
  return (
    <section aria-label="Acompanhamento do processo">
      <p className={cartao.classe}><strong>{cartao.titulo}</strong></p>
      <ol>
        {acompanhamento.etapas.map((e, i) => (
          <li key={e.titulo} aria-current={e.status === 'em_andamento' ? 'step' : undefined}>
            <span>{i + 1}. {e.titulo}</span> <span className={CLASSE[e.status]}>{ROTULO[e.status]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
