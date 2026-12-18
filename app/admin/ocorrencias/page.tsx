import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** As ocorrências dos moradores estão na lista única da tela Ocorrências (/admin/solicitacoes). */
export default function Pagina() {
  redirect('/admin/painel#ocorrencias');
}
