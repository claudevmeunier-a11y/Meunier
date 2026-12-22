import { Entrada, type ParametrosEntrada } from './entrada';
export const metadata = { title: 'Entrar · Golden Park Ecolazer Residence' };
export default function Pagina({searchParams}: {searchParams: ParametrosEntrada}) { return <Entrada searchParams={searchParams}/>; }
