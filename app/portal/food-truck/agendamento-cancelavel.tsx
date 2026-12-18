'use client';
import { useState, type ReactNode } from 'react';

/**
 * Linha de um próximo agendamento: informações à esquerda e "Cancelar" à direita, sempre na mesma linha.
 * A confirmação abre logo abaixo, dentro do cartão, sem mover o botão. O envio usa a ação de servidor existente.
 */
export function AgendamentoCancelavel({ id, data, detalhe, acao, confirmarAcao, horaLimite }: {
  horaLimite: number; id: string; data: string; detalhe: string; acao: (fd: FormData) => Promise<void>;
  /** Presente só quando a presença já pode ser confirmada. */
  confirmarAcao?: (fd: FormData) => Promise<void>;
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
        <button type="button" className="ft-cancelar ft-agendamento-cancelar" aria-expanded={aberto} aria-controls={idConfirma} onClick={() => setAberto((v) => !v)}>
          Cancelar
        </button>
      </div>
      {confirmarAcao && !aberto && (
        <form action={confirmarAcao} className="ft-agendamento-confirma">
          <p>Confirme sua presença até as {horaLimite}h do dia da visita. Sem confirmação nem cancelamento, a visita vira falta.</p>
          <input type="hidden" name="id" value={id} />
          <button type="submit" className="ft-agendar-minha">Confirmar presença</button>
        </form>
      )}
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
