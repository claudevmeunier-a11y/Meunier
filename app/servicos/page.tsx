import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Serviços · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Serviços</h1>
      <div className="cartoes">
        {CONTEUDO.servicos.map((item) => (
          <article className="cartao" key={item.titulo}>
            <h2>{item.titulo}</h2>
            <p>{item.texto}</p>
          </article>
        ))}
      </div>
    </>
  );
}
