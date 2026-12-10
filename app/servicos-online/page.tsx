import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Serviços online · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Serviços online</h1>
      <p>Solicitações online disponíveis em breve.</p>
      <p>Comunicado de saída de unidade exige acesso autenticado ao portal do morador.</p>
    </>
  );
}
