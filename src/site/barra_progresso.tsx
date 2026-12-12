export type StatusPasso = 'concluido' | 'em_andamento' | 'aguardando' | 'pendencia';
export type PassoProgresso = { titulo: string; status: StatusPasso };

const ROTULO: Record<StatusPasso, string> = {
  concluido: 'Concluído',
  em_andamento: 'Em andamento',
  aguardando: 'Aguardando',
  pendencia: 'Pendência',
};

/** Barra de progresso horizontal: círculo por etapa, linha de ligação e rótulo embaixo. */
export function BarraProgresso({ passos }: { passos: PassoProgresso[] }) {
  return (
    <ol className="progresso" aria-label="Progresso do processo">
      {passos.map((p, i) => (
        <li key={p.titulo} className={`progresso-passo ${p.status}`} aria-current={p.status === 'em_andamento' ? 'step' : undefined}>
          <span className="progresso-circulo" aria-hidden="true">{p.status === 'concluido' ? '✓' : i + 1}</span>
          <span className="progresso-titulo">{p.titulo}</span>
          <span className="progresso-status">{ROTULO[p.status]}</span>
        </li>
      ))}
    </ol>
  );
}
