import type { MensagemAdministracao } from '../servicos/acompanhamento_pedido';

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

/** Mensagens da administração ao solicitante: complementações pedidas e observações. Status sempre com texto. */
export function MensagensAdministracao({ mensagens }: { mensagens: MensagemAdministracao[] }) {
  if (mensagens.length === 0) return null;
  const abertas = mensagens.filter((m) => m.tipo === 'complementacao' && !m.resolvida).length;
  return (
    <section className="mensagens-adm" aria-labelledby="mensagens-adm-titulo">
      <h3 id="mensagens-adm-titulo">Mensagens da administração</h3>
      {abertas > 0 && (
        <p className="mensagens-adm-alerta" role="status">
          {abertas === 1 ? 'Há 1 complementação pendente.' : `Há ${abertas} complementações pendentes.`} Envie o que foi pedido para o processo continuar.
        </p>
      )}
      <ul>
        {mensagens.map((m, i) => (
          <li key={i}>
            <span className={`status ${m.tipo === 'observacao' ? 'status-info' : m.resolvida ? 'status-ok' : 'status-pendencia'}`}>
              {m.tipo === 'observacao' ? 'Aviso' : m.resolvida ? 'Complementação resolvida' : 'Complementação pendente'}
            </span>
            <p>{m.texto}</p>
            <small>{quando(m.em)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
