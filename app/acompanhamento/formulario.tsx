'use client';
import { useActionState } from 'react';
import { entrarCandidatoAcao, type EstadoEntradaCandidato } from './acoes';

const INICIAL: EstadoEntradaCandidato = {};

export function FormularioCandidato() {
  const [estado, acao, pendente] = useActionState(entrarCandidatoAcao, INICIAL);
  return (
    <form action={acao} className="formulario" aria-describedby={estado.erro ? 'erro-entrada' : undefined}>
      <label className="campo campo-obrigatorio">
        E-mail <span className="asterisco" aria-hidden="true">*</span>
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label className="campo campo-obrigatorio">
        Senha <span className="asterisco" aria-hidden="true">*</span>
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      {estado.erro && <p id="erro-entrada" className="mensagem mensagem-erro" role="alert">{estado.erro}</p>}
      <div className="acoes">
        <button className="btn btn-primario" type="submit" disabled={pendente}>Entrar</button>
      </div>
    </form>
  );
}
