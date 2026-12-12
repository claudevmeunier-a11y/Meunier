'use client';
import { useActionState } from 'react';
import { anexarDocumentoAcao, type EstadoDocumento } from './acoes';

const inicial: EstadoDocumento = {};

export function FormularioDocumentos({ protocolo, email }: { protocolo: string; email: string }) {
  const [estado, acao, pendente] = useActionState(anexarDocumentoAcao, inicial);
  return (
    <form action={acao} className="cartao" encType="multipart/form-data">
      <h3>Anexar documentos</h3>
      <p>Envie o documento de identidade e, se houver, contrato e ficha cadastral. PDF digitalizado, até 10 MB. Foto de celular não é aceita.</p>
      <input type="hidden" name="protocolo" value={protocolo} />
      <input type="hidden" name="email" value={email} />
      <p>
        <label>Tipo<br />
          <select name="tipo" required defaultValue="documento_identidade">
            <option value="documento_identidade">Documento de identidade</option>
            <option value="comprovante_endereco">Comprovante de endereço</option>
            <option value="contrato">Contrato</option>
            <option value="ficha_cadastral">Ficha cadastral</option>
            <option value="outro">Outro</option>
          </select>
        </label>
      </p>
      <p><label>Arquivo<br /><input type="file" name="arquivo" accept="application/pdf,image/jpeg,image/png,image/webp" required /></label></p>
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.ok && <p role="status">{estado.ok}</p>}
      <button className="btn btn-primario" type="submit" disabled={pendente}>Enviar documento</button>
    </form>
  );
}
