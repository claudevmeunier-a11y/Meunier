import { Icone } from './icones';

/** Campo universal de envio de arquivo (DESIGN_SYSTEM §4): ícone, nome, formatos e limite, escolha do arquivo. Sem JavaScript. */
export function CampoDocumento({ nome, titulo, ajuda, obrigatorio = false, accept }: {
  nome: string;
  titulo: string;
  ajuda: string;
  obrigatorio?: boolean;
  accept: string;
}) {
  return (
    <label className="gp-envio">
      <span className="gp-envio-caixa" aria-hidden="true"><Icone chave="doc" /></span>
      <span className="gp-envio-texto">
        <span className="gp-envio-titulo">{titulo}{obrigatorio ? ' *' : ''}</span>
        <span className="gp-envio-ajuda">{ajuda}</span>
      </span>
      <input name={nome} type="file" accept={accept} required={obrigatorio} className="gp-envio-input" />
    </label>
  );
}
