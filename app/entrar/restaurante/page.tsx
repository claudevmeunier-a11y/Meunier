import { redirect } from 'next/navigation';
import type { ParametrosEntrada } from '../entrada';
export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };
/** Endereço legado: todos os perfis entram pela mesma tela institucional. */
export default async function Pagina({searchParams}: {searchParams: ParametrosEntrada}) {
  const {redefinida, senha} = await searchParams;
  const q = new URLSearchParams();
  if (redefinida) q.set('redefinida', redefinida);
  if (senha) q.set('senha', senha);
  redirect(q.size ? '/entrar?' + q.toString() : '/entrar');
}
