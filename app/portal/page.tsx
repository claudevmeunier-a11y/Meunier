import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Portal do morador · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Portal do morador</h1>
      <p>O acesso ao portal será liberado após a implantação da autenticação de moradores.</p>
      <p>Enquanto isso, a administração atende pelo canal de contato.</p>
    </>
  );
}
