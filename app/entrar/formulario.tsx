'use client';
import { CampoSenha } from './campo-senha';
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
      <p className="campo"><label>E-mail<br /><input name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label></p>
      <CampoSenha name="senha" rotulo="Senha" autoComplete="current-password" valor={senha} onChange={setSenha} />
      {estado.pedirMfa && (
        <p className="campo"><label>Código do autenticador<br /><input name="codigo" inputMode="numeric" autoComplete="one-time-code" required /></label></p>
      )}
      {estado.erro && <p role="alert" className="entrar-erro">{estado.erro}</p>}
      <p><button className="botao entrar-botao" type="submit" disabled={pendente}>Entrar</button></p>
    </form>
  );
}
