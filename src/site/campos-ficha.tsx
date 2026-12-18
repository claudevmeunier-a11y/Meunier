import { PARENTESCOS, ROTULOS_PARENTESCO } from '@/src/cadastro/ficha';
import { CamposPessoa } from './campos-pessoa';
import { ROTULO_TIPO_PESSOA, type TipoPessoa } from './tipos-pessoa';

/** Campos do formulário de ficha para os tipos de pessoa permitidos na tela. */
export function CamposFicha({ tipos }: { tipos: TipoPessoa[] }) {
  return (
    <CamposPessoa
      tipos={tipos.map((t) => ({ valor: t, rotulo: ROTULO_TIPO_PESSOA[t] }))}
      parentescos={PARENTESCOS.map((p) => ({ valor: p, rotulo: ROTULOS_PARENTESCO[p] }))}
    />
  );
}
