import { redirect } from 'next/navigation';

// A agenda é uma só: a página antiga da associação foi substituída por /portal/eventos.
export default function Pagina() {
  redirect('/portal/eventos');
}
