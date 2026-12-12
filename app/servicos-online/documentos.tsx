'use client';
import { useActionState } from 'react';
import { anexarDocumentoAcao, type EstadoDocumento } from './acoes';

const inicial: EstadoDocumento = {};

export function FormularioDocumentos({ protocolo, email }: { protocolo: string; email: string }) {
  const [estado, acao, pendente] = useActionState(anexarDocumentoAcao, inicial);
  return (
    <form action={acao} className="cartao envio-documento" encType="multipart/form-data">
      <div className="envio-cabecalho">
        <span className="trilha-situacao-icone" aria-hidden="true">↑</span>
        <div>
          <h2>Envio da documentação</h2>
          <p>Anexe os documentos para a análise do seu pedido.</p>
        </div>
      </div>
      <input type="hidden" name="protocolo" value={protocolo} />
      <input type="hidden" name="email" value={email} />
      <label className="envio-select">Tipo do documento
        <select name="tipo" required defaultValue="documento_identidade">
          <option value="documento_identidade">Documento de identidade (RG, CNH)</option>
          <option value="comprovante_endereco">Comprovante de endereço</option>
          <option value="contrato">Contrato de posse ou aluguel</option>
          <option value="ficha_cadastral">Ficha cadastral</option>
          <option value="outro">Outro</option>
        </select>
      </label>
      <label className="envio-area">
        <span>Selecionar arquivo</span>
        <input type="file" name="arquivo" accept="application/pdf,image/jpeg,image/png,image/webp" required />
        <span className="envio-ajuda">PDF digitalizado, JPG ou PNG, até 10 MB. Foto de celular não é aceita.</span>
      </label>
      <div className="envio-orientacoes">
        <strong>Orientações</strong>
        <ul>
          <li>Os arquivos devem estar legíveis e dentro da validade.</li>
          <li>Formatos aceitos: PDF, JPG ou PNG.</li>
          <li>Tamanho máximo por arquivo: 10 MB.</li>
        </ul>
      </div>
      {estado.erro && <p className="mensagem mensagem-erro" role="alert">{estado.erro}</p>}
      {estado.ok && <p className="mensagem mensagem-ok" role="status">{estado.ok}</p>}
      <div className="acoes">
        <button className="btn btn-primario" type="submit" disabled={pendente}>Enviar documento</button>
      </div>
    </form>
  );
}
