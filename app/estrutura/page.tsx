import { AvisoProvisorio } from '@/src/site/componentes';
import { CONTEUDO } from '@/src/site/conteudo';

export const metadata = { title: 'Nossa estrutura · Golden Park Ecolazer Residence' };

export default function Pagina() {
  return (
    <>
      <AvisoProvisorio />
      <h1>Nossa estrutura</h1>
      <div className="cartoes">
        {CONTEUDO.estrutura.map((item) => (
          <article className="cartao" key={item.titulo}>
            <h2>{item.titulo}</h2>
            <p>{item.texto}</p>
          </article>
        ))}
      </div>
    </>
  );
}
