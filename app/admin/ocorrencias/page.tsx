import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** A fila de ocorrências dos moradores foi unificada na tela Ocorrências (/admin/solicitacoes). */
export default function Pagina() {
  redirect('/admin/solicitacoes#ocorrencias-moradores');
}
