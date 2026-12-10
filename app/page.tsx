import Image from 'next/image';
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
        <p><a className="botao" href="/portal">Acessar o portal do morador</a></p>
      </section>
      <section aria-labelledby="atalhos">
        <h2 id="atalhos">Acesso rápido</h2>
        <div className="cartoes">
          <a className="cartao" href="/estrutura">Nossa estrutura</a>
          <a className="cartao" href="/servicos">Serviços</a>
          <a className="cartao" href="/servicos-online">Serviços online</a>
          <a className="cartao" href="/localizacao">Localização</a>
          <a className="cartao" href="/contato">Contato</a>
        </div>
      </section>
      <section aria-label="Assistente virtual">
        <p>
          <Image src="/marca/olivia-arvore.jpg" alt="" width={120} height={120} style={{ borderRadius: 12 }} />
          {' '}Olívia, nossa assistente virtual, estará disponível em breve.
        </p>
      </section>
    </>
  );
}
