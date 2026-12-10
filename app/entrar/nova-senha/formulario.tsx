'use client';
import { useActionState } from 'react';
import { novaSenhaAcao, type EstadoNovaSenha } from './acoes';

const inicial: EstadoNovaSenha = {};

export function FormularioNovaSenha() {
  const [estado, acao, pendente] = useActionState(novaSenhaAcao, inicial);
  return (
    <form action={acao} className="cartao">
      <p><label>Nova senha (mínimo 12 caracteres)<br /><input name="novaSenha" type="password" required minLength={12} autoComplete="new-password" /></label></p>
      <p><label>Confirme a nova senha<br /><input name="confirmacao" type="password" required minLength={12} autoComplete="new-password" /></label></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="botao" type="submit" disabled={pendente}>Salvar nova senha</button></p>
    </form>
  );
}
