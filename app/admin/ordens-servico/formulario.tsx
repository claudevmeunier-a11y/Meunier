'use client';
import { startTransition, useActionState, type FormEvent, type ReactNode } from 'react';
import type { EstadoFormulario } from './acoes';

/** Formulário com aviso de erro no lugar, sem perder o que foi digitado, e envio bloqueado durante o processamento. */
export function FormularioOs({ acao, rotulo, children }: {
  acao: (anterior: EstadoFormulario, fd: FormData) => Promise<EstadoFormulario>; rotulo: string; children?: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, null);
  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => enviar(fd));
  }
  return (
    <form onSubmit={aoEnviar} className="perfis-conteudo os-formulario">
      {estado?.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{estado.erro}</p>}
      {children}
      <button type="submit" className="botao" disabled={enviando}>{enviando ? 'Salvando…' : rotulo}</button>
    </form>
  );
}
