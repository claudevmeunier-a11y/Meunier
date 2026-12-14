import { AvisoProvisorio } from '@/src/site/componentes';
import { redirect } from 'next/navigation';
import { areaInicial } from '@/src/site/area_inicial';
import { sessaoBase } from '@/src/site/sessao';
import { carregarSite } from '@/src/site/fonte';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  // Quem está logado vai para a sua área inicial, sem a página pública.
  if (await sessaoBase()) redirect(await areaInicial());
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <section className="hero" aria-labelledby="titulo" style={{ backgroundImage: "url('/marca/hero-represa.webp')" }}>
        <div className="hero-conteudo">
          <h1 id="titulo" className="hero-titulo">Onde a natureza é uma extensão da sua casa.</h1>
        </div>
      </section>
    </>
  );
}
