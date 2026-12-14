import { AvisoProvisorio } from '@/src/site/componentes';
import { redirect } from 'next/navigation';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
import { sessaoBase } from '@/src/site/sessao';
import { carregarSite } from '@/src/site/fonte';

export const dynamic = 'force-dynamic';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ publica?: string }> }) {
  // Quem está logado vai para a sua área inicial, sem a página pública.
  // "?publica=1" abre a página pública mesmo logado (botão Início da barra de baixo).
  const { publica } = await searchParams;
  const sessao = await sessaoBase();
  if (publica !== '1' && sessao) redirect(await areaInicialDoContexto(sessao.ctx));
  const site = await carregarSite();
  return (
    <>
      <AvisoProvisorio />
      <section className="hero hero-fundo" aria-labelledby="titulo">
        <div className="hero-conteudo">
          <h1 id="titulo" className="hero-titulo">Onde a natureza é uma extensão da sua casa.</h1>
        </div>
      </section>
    </>
  );
}
