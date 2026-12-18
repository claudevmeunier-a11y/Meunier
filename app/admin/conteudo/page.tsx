import { redirect } from 'next/navigation';

/** O conteúdo do site fica em Configurações › Conteúdo do site. */
export default function Pagina() {
  redirect('/admin/configuracoes/conteudo');
}
