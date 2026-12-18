'use client';
import { useActionState } from 'react';
import { esqueciAcao, type EstadoEsqueci } from './acoes';

const inicial: EstadoEsqueci = {};

export function FormularioEsqueci() {
  const [estado, acao, pendente] = useActionState(esqueciAcao, inicial);
  if (estado.enviado) {
    return <p role="status" className="cartao">Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha. O link vale por 1 hora.</p>;
  }
  return (
    <form action={acao} className="cartao">
      <p className="campo"><label>E-mail cadastrado<br /><input name="email" type="email" required autoComplete="username" /></label></p>
      {estado.erro && <p role="alert" className="entrar-erro">{estado.erro}</p>}
      <p><button className="botao entrar-botao" type="submit" disabled={pendente}>Enviar link</button></p>
    </form>
  );
}
