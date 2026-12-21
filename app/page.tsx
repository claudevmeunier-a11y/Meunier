import { AvisoProvisorio } from '@/src/site/componentes';
import { redirect } from 'next/navigation';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
import { sessaoBase } from '@/src/site/sessao';
import { CarrosselInicio } from '@/src/site/carrossel-inicio';

export const dynamic = 'force-dynamic';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ publica?: string }> }) {
  // Quem está logado vai para a sua área inicial, sem a página pública.
  // "?publica=1" abre a página pública mesmo logado (botão Início da barra de baixo).
  const { publica } = await searchParams;
  const sessao = await sessaoBase();
  if (publica !== '1' && sessao) redirect(await areaInicialDoContexto(sessao.ctx));
  // A portaria é a imagem inicial (definida no CSS). As demais fotos reais foram selecionadas pela Associação.
  const fotos = ['/marca/carrossel/represa-01.webp', '/marca/carrossel/piscina.jpg', '/marca/carrossel/tenis.jpeg', '/marca/carrossel/golden-kids.jpg', '/marca/carrossel/jaboticabeiras.jpg'];
  return (
    <>
      <AvisoProvisorio />
      <section className="hero hero-fundo hero-carrossel" aria-labelledby="titulo">
        <CarrosselInicio fotos={fotos} />
        <div className="hero-conteudo">
          <h1 id="titulo" className="hero-titulo">Onde a natureza é uma extensão da sua casa.</h1>
        </div>
      </section>
    </>
  );
}
