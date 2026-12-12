'use client';
import { useActionState } from 'react';
import { confirmarCodigoAcao, solicitarMudancaAcao, type EstadoMudanca } from './acoes';

const inicial: EstadoMudanca = {};

function ConfirmacaoCodigo({ protocolo, email }: { protocolo: string; email: string }) {
  const [estado, acao, pendente] = useActionState(confirmarCodigoAcao, inicial);
  if (estado.confirmado) {
    return (
      <p role="status">
        E-mail confirmado. Protocolo <strong>{protocolo}</strong>. A administração vai entrar em contato para confirmar a mudança.
      </p>
    );
  }
  return (
    <form action={acao} className="cartao">
      <p>Enviamos um código de 6 dígitos para <strong>{email}</strong>. Digite-o abaixo (vale por 15 minutos).</p>
      <input type="hidden" name="protocolo" value={protocolo} />
      <input type="hidden" name="email" value={email} />
      <p><label>Código<br /><input name="codigo" required inputMode="numeric" maxLength={6} autoComplete="one-time-code" /></label></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="btn btn-primario" type="submit" disabled={pendente}>Confirmar e-mail</button></p>
    </form>
  );
}

export function FormularioMudanca() {
  const [estado, acao, pendente] = useActionState(solicitarMudancaAcao, inicial);
  if (estado.protocolo && estado.email) {
    return (
      <>
        <p role="status">
          Pedido recebido. Protocolo: <strong>{estado.protocolo}</strong>. Guarde este número.
        </p>
        <ConfirmacaoCodigo protocolo={estado.protocolo} email={estado.email} />
      </>
    );
  }
  return (
    <form action={acao} className="cartao">
      <p><label>Nome completo<br /><input name="nome" required maxLength={120} autoComplete="name" /></label></p>
      <p><label>CPF<br /><input name="cpf" required maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" /></label></p>
      <p><label>E-mail<br /><input name="email" type="email" required maxLength={254} autoComplete="email" /></label></p>
      <p><label>Telefone (opcional)<br /><input name="telefone" type="tel" maxLength={30} autoComplete="tel" /></label></p>
      <p><label>Unidade (identificador)<br /><input name="unidade" required maxLength={40} /></label></p>
      <p><label>Data prevista da mudança<br /><input name="dataPrevista" type="date" required /></label></p>
      <p>
        <label>Você é<br />
          <select name="condicao" required defaultValue="">
            <option value="" disabled>Escolha</option>
            <option value="proprietario">proprietário (apresentará contrato de compra e venda)</option>
            <option value="inquilino">inquilino (apresentará contrato de aluguel)</option>
            <option value="morador">morador (apresentará documento de identificação e comprovante de endereço)</option>
          </select>
        </label>
      </p>
      <p><small>
        <strong>Proprietário:</strong> seu nome consta na matrícula do imóvel, porque você comprou o imóvel. Você pode morar nele ou não.<br />
        <strong>Inquilino:</strong> você mora no imóvel, mas o proprietário é outra pessoa, e você tem contrato de aluguel.<br />
        <strong>Morador:</strong> você mora no imóvel, mas não é proprietário nem inquilino. Apresenta documento de identificação e comprovante de endereço.<br />
        Se você consta na matrícula, escolha proprietário. Se tem contrato de aluguel, escolha inquilino. Se só mora com o responsável, escolha morador.
      </small></p>
      <p><small>Seu CPF é usado só para identificar o pedido. Ele fica guardado de forma cifrada.</small></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      <p><button className="btn btn-primario" type="submit" disabled={pendente}>Enviar pedido</button></p>
    </form>
  );
}
