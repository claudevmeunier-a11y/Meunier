'use client';
import { useActionState } from 'react';
import { redefinirAcao, type EstadoRedefinir } from './acoes';

const inicial: EstadoRedefinir = {};

export function FormularioRedefinir({ token }: { token: string }) {
  const [estado, acao, pendente] = useActionState(redefinirAcao, inicial);
  return (
    <form action={acao} className="cartao">
      <input type="hidden" name="token" value={token} />
      <p><label>Nova senha (mínimo 12 caracteres)<br /><input name="novaSenha" type="password" required minLength={12} autoComplete="new-password" /></label></p>
      <p><label>Confirme a nova senha<br /><input name="confirmacao" type="password" required minLength={12} autoComplete="new-password" /></label></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="botao" type="submit" disabled={pendente}>Salvar nova senha</button></p>
    </form>
  );
}
