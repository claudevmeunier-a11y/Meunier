import { AvisoProvisorio } from '@/src/site/componentes';
import { carregarSite } from '@/src/site/fonte';
import { CONTEUDO } from '@/src/site/conteudo';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <section className="destaque" aria-labelledby="titulo">
        <h1 id="titulo" style={{ color: '#fff', borderColor: 'var(--dourado)' }}>{CONTEUDO.nomeOficial}</h1>
        <p>{site.apresentacao.texto}</p>
        <p><a className="botao" href="/localizacao">Como chegar</a></p>
      </section>
      <section aria-labelledby="atalhos">
        <h2 id="atalhos">Acesso rápido</h2>
        <div className="cartoes">
          <a className="cartao" href="/localizacao">Localização</a>
          <a className="cartao" href="/contato">Contato</a>
        </div>
      </section>
    </>
  );
}
