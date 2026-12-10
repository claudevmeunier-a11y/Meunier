'use client';
import { useActionState, useState } from 'react';
import { entrarAcao, type EstadoEntrada } from './acoes';

const inicial: EstadoEntrada = {};

/** Campos controlados: o React limpa campos não controlados após o envio, e o segundo passo (MFA) precisa deles. */
export function FormularioEntrada({ destino }: { destino: string }) {
  const [estado, acao, pendente] = useActionState(entrarAcao, inicial);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  return (
    <form action={acao} className="cartao">
      <input type="hidden" name="destino" value={destino} />
      <p><label>E-mail<br /><input name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label></p>
      <p><label>Senha<br /><input name="senha" type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label></p>
      {estado.pedirMfa && (
        <p><label>Código do autenticador<br /><input name="codigo" inputMode="numeric" autoComplete="one-time-code" required /></label></p>
      )}
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="botao" type="submit" disabled={pendente}>Entrar</button></p>
    </form>
  );
}
