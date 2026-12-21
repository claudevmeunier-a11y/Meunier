'use client';
import { useState, type ReactNode } from 'react';

/**
 * Linha de um próximo agendamento: informações à esquerda e "Cancelar" à direita, sempre na mesma linha.
 * A confirmação abre logo abaixo, dentro do cartão, sem mover o botão. O envio usa a ação de servidor existente.
 */
export function AgendamentoCancelavel({ id, data, detalhe, acao, confirmada = false }: {
  id: string; data: string; detalhe: string; acao: (fd: FormData) => Promise<void>;
  /** Situação informativa; a confirmação de presença ocorre somente por e-mail. */
  confirmada?: boolean;
}): ReactNode {
  const [aberto, setAberto] = useState(false);
  const idConfirma = `confirma-${id}`;
  return (
    <li className="ft-agendamento">
      <div className="ft-agendamento-linha">
        <div className="ft-agendamento-info">
          <strong>{data}</strong>
          <span>{detalhe}</span>
        </div>
        <span className={`ft-agendamento-situacao ${confirmada ? 'ft-agendamento-confirmada' : 'ft-agendamento-pendente'}`}>
          {confirmada ? 'Confirmado' : 'Aguardando confirmação'}
        </span>
        <div className="ft-agendamento-acoes">
          <button type="button" className="ft-agendamento-cancelar ft-btn-cancelar-visita" aria-expanded={aberto} aria-controls={idConfirma} onClick={() => setAberto((v) => !v)}>
            Cancelar
          </button>
        </div>
      </div>
      {aberto && (
        <div className="ft-agendamento-confirma" id={idConfirma} role="group" aria-label={`Cancelar a visita de ${data}`}>
          <p>Cancelar esta visita? A vaga ficará disponível para outros food trucks.</p>
          <form action={acao} className="ft-agendamento-botoes">
            <input type="hidden" name="id" value={id} />
            <button type="button" className="ft-agendamento-voltar" onClick={() => setAberto(false)}>Voltar</button>
            <button type="submit" className="ft-cancelar ft-cancelar-sim">Confirmar cancelamento</button>
          </form>
        </div>
      )}
    </li>
  );
}
