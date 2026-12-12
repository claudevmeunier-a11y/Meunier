'use client';
import { useActionState } from 'react';
import { concluirCadastroAcao, pedirCodigoAcao, type EstadoCadastro } from './acoes';

const INICIAL: EstadoCadastro = {};

export function FormularioCodigo() {
  const [estado, acao, pendente] = useActionState(pedirCodigoAcao, INICIAL);
  return (
    <form action={acao}>
      <p>
        <label>E-mail<br /><input name="email" type="email" autoComplete="email" required defaultValue={estado.email} /></label>
      </p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.aviso && <p role="status">{estado.aviso}</p>}
      <p><button className="btn btn-secundario" type="submit" disabled={pendente}>Enviar código</button></p>
    </form>
  );
}

export function FormularioConclusao() {
  const [estado, acao, pendente] = useActionState(concluirCadastroAcao, INICIAL);
  return (
    <form action={acao}>
      <p>
        <label>E-mail<br /><input name="email" type="email" autoComplete="email" required defaultValue={estado.email} /></label>
      </p>
      <p>
        <label>Código recebido por e-mail<br /><input name="codigo" inputMode="numeric" pattern="[0-9]{6}" required /></label>
      </p>
      <p>
        <label>Nome<br /><input name="nome" autoComplete="name" required /></label>
      </p>
      <p>
        <label>Senha (mínimo 12 caracteres)<br /><input name="senha" type="password" autoComplete="new-password" minLength={12} required /></label>
      </p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="btn btn-primario" type="submit" disabled={pendente}>Criar conta</button></p>
    </form>
  );
}
