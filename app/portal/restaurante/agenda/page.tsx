import { redirect } from 'next/navigation';
/** Preserva links antigos; todos consultam a única Agenda Oficial. */
export default function Pagina(){ redirect('/portal/eventos'); }
