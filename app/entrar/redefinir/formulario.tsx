'use client';
import { CampoSenha } from '../campo-senha';
import { useActionState } from 'react';
import { redefinirAcao, type EstadoRedefinir } from './acoes';

const inicial: EstadoRedefinir = {};

export function FormularioRedefinir({ token }: { token: string }) {
  const [estado, acao, pendente] = useActionState(redefinirAcao, inicial);
  return (
    <form action={acao} className="cartao">
      <input type="hidden" name="token" value={token} />
      <CampoSenha name="novaSenha" rotulo="Nova senha (mínimo 6 caracteres, com letras e números)" autoComplete="new-password" minLength={6} />
      <CampoSenha name="confirmacao" rotulo="Confirme a nova senha" autoComplete="new-password" minLength={6} />
      {estado.erro && <p role="alert" className="entrar-erro">{estado.erro}</p>}
      <p><button className="botao entrar-botao" type="submit" disabled={pendente}>Salvar nova senha</button></p>
    </form>
  );
}
