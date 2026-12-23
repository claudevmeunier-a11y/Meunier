'use client';
import { InputSenha } from '@/src/site/input-senha';
import { useActionState } from 'react';
import { concluirCadastroAcao, pedirCodigoAcao, type EstadoCadastro } from './acoes';

const INICIAL: EstadoCadastro = {};

export function FormularioCodigo() {
  const [estado, acao, pendente] = useActionState(pedirCodigoAcao, INICIAL);
  return (
    <form action={acao} className="formulario">
      <label className="campo campo-obrigatorio">
        E-mail do pedido <span className="asterisco" aria-hidden="true">*</span>
        <span className="campo-ajuda">Use o mesmo e-mail informado no pedido de mudança.</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={estado.email} />
      </label>
      {estado.erro && <p className="mensagem mensagem-erro" role="alert">{estado.erro}</p>}
      {estado.aviso && <p className="mensagem mensagem-ok" role="status">{estado.aviso}</p>}
      <div className="acoes">
        <button className="btn btn-secundario" type="submit" disabled={pendente}>Enviar código</button>
      </div>
    </form>
  );
}

export function FormularioConclusao() {
  const [estado, acao, pendente] = useActionState(concluirCadastroAcao, INICIAL);
  return (
    <form action={acao} className="formulario">
      <label className="campo campo-obrigatorio">
        E-mail <span className="asterisco" aria-hidden="true">*</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={estado.email} />
      </label>
      <label className="campo campo-obrigatorio">
        Código recebido por e-mail <span className="asterisco" aria-hidden="true">*</span>
        <span className="campo-ajuda">Seis números. Vale por 15 minutos.</span>
        <input name="codigo" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required />
      </label>
      <label className="campo campo-obrigatorio">
        Nome <span className="asterisco" aria-hidden="true">*</span>
        <input name="nome" autoComplete="name" required />
      </label>
      <label className="campo campo-obrigatorio">
        Senha <span className="asterisco" aria-hidden="true">*</span>
        <span className="campo-ajuda">Mínimo de 6 caracteres, com letras e números.</span>
        <InputSenha name="senha" autoComplete="new-password" minLength={6} required />
      </label>
      {estado.erro && <p className="mensagem mensagem-erro" role="alert">{estado.erro}</p>}
      <div className="acoes">
        <button className="btn btn-primario" type="submit" disabled={pendente}>Criar conta</button>
      </div>
    </form>
  );
}
