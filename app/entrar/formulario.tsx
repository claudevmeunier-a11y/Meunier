'use client';
import { useActionState } from 'react';
import { entrarAcao, type EstadoEntrada } from './acoes';

const inicial: EstadoEntrada = {};

export function FormularioEntrada() {
  const [estado, acao, pendente] = useActionState(entrarAcao, inicial);
  return (
    <form action={acao} className="cartao">
      <p><label>E-mail<br /><input name="email" type="email" required autoComplete="username" /></label></p>
      <p><label>Senha<br /><input name="senha" type="password" required autoComplete="current-password" /></label></p>
      {estado.pedirMfa && (
        <p><label>Código do autenticador<br /><input name="codigo" inputMode="numeric" autoComplete="one-time-code" /></label></p>
      )}
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="botao" type="submit" disabled={pendente}>Entrar</button></p>
    </form>
  );
}
