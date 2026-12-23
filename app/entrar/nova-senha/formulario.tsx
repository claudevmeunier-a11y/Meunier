'use client';
import { CampoSenha } from '../campo-senha';
import { useActionState } from 'react';
import { novaSenhaAcao, type EstadoNovaSenha } from './acoes';

const inicial: EstadoNovaSenha = {};

export function FormularioNovaSenha() {
  const [estado, acao, pendente] = useActionState(novaSenhaAcao, inicial);
  return (
    <form action={acao} className="cartao">
      <CampoSenha name="novaSenha" rotulo="Nova senha (mínimo 6 caracteres, com letras e números)" autoComplete="new-password" minLength={6} />
      <CampoSenha name="confirmacao" rotulo="Confirme a nova senha" autoComplete="new-password" minLength={6} />
      {estado.erro && <p role="alert" className="entrar-erro">{estado.erro}</p>}
      <p><button className="botao entrar-botao" type="submit" disabled={pendente}>Salvar nova senha</button></p>
    </form>
  );
}
