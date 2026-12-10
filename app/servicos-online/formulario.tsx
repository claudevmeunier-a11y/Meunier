'use client';
import { useActionState } from 'react';
import { solicitarMudancaAcao, type EstadoMudanca } from './acoes';
import { FormularioDocumentos } from './documentos';

const inicial: EstadoMudanca = {};

export function FormularioMudanca() {
  const [estado, acao, pendente] = useActionState(solicitarMudancaAcao, inicial);
  if (estado.protocolo && estado.email) {
    return (
      <>
        <p role="status">
          Pedido recebido. Protocolo: <strong>{estado.protocolo}</strong>. Guarde este número.
          A administração analisará e entrará em contato.
        </p>
        <FormularioDocumentos protocolo={estado.protocolo} email={estado.email} />
      </>
    );
  }
  return (
    <form action={acao} className="cartao">
      <p><label>Nome completo<br /><input name="nome" required maxLength={120} autoComplete="name" /></label></p>
      <p><label>E-mail<br /><input name="email" type="email" required maxLength={254} autoComplete="email" /></label></p>
      <p><label>Telefone (opcional)<br /><input name="telefone" type="tel" maxLength={30} autoComplete="tel" /></label></p>
      <p><label>Unidade (identificador)<br /><input name="unidade" required maxLength={40} /></label></p>
      <p><label>Data prevista da mudança<br /><input name="dataPrevista" type="date" required /></label></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="botao" type="submit" disabled={pendente}>Enviar pedido</button></p>
    </form>
  );
}
