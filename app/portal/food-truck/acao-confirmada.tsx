'use client';
import { useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export function BotaoEnviar({ rotulo, perigo }: { rotulo: string; perigo?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={perigo ? 'ft-cancelar ft-cancelar-sim' : 'ft-agendar-minha'} disabled={pending} aria-busy={pending}>
      {pending ? 'Processando…' : rotulo}
    </button>
  );
}

/**
 * Ação principal com confirmação compacta antes do envio (agendar, entrar na fila, cancelar).
 * A confirmação abre no lugar, sem modal; o envio fica bloqueado enquanto processa (evita duplicidade).
 * O servidor continua validando tudo.
 */
export function AcaoConfirmada({ rotulo, icone, titulo, linhas, nota, confirmar, campos, acao, perigo, secundario }: {
  rotulo: string; icone?: ReactNode; titulo: string; linhas: [string, string][]; nota?: string; confirmar: string;
  campos: Record<string, string>; acao: (fd: FormData) => Promise<void>; perigo?: boolean; secundario?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) {
    return (
      <button type="button" className={`ft-agendar-minha${secundario ? ' ft-agendar-secundario' : ''}`} onClick={() => setAberto(true)}>
        {icone}<span>{rotulo}</span>
      </button>
    );
  }
  return (
    <div className="ft-confirmacao" role="group" aria-label={titulo}>
      <h3>{titulo}</h3>
      <dl>{linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {nota && <p className="ft-confirmacao-nota">{nota}</p>}
      <form action={acao} className="ft-confirmacao-botoes">
        {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="button" className="ft-agendamento-voltar" onClick={() => setAberto(false)}>Voltar</button>
        <BotaoEnviar rotulo={confirmar} perigo={perigo} />
      </form>
    </div>
  );
}
