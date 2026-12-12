'use client';
import { useActionState } from 'react';
import { entrarCandidatoAcao, type EstadoEntradaCandidato } from './acoes';

const INICIAL: EstadoEntradaCandidato = {};

export function FormularioCandidato() {
  const [estado, acao, pendente] = useActionState(entrarCandidatoAcao, INICIAL);
  return (
    <form action={acao}>
      <p>
        <label>E-mail<br /><input name="email" type="email" autoComplete="username" required /></label>
      </p>
      <p>
        <label>Senha<br /><input name="senha" type="password" autoComplete="current-password" required /></label>
      </p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="btn btn-primario" type="submit" disabled={pendente}>Entrar</button></p>
    </form>
  );
}
