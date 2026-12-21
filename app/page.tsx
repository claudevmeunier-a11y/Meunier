import { AvisoProvisorio } from '@/src/site/componentes';
import { redirect } from 'next/navigation';
import { areaInicialDoContexto } from '@/src/site/area_inicial';
import { sessaoBase } from '@/src/site/sessao';
import { fotosPublicadas } from '@/src/conteudo/servico';
import { obterPool } from '@/src/nucleo/pool';
import { CarrosselInicio } from '@/src/site/carrossel-inicio';

export const dynamic = 'force-dynamic';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ publica?: string }> }) {
  // Quem está logado vai para a sua área inicial, sem a página pública.
  // "?publica=1" abre a página pública mesmo logado (botão Início da barra de baixo).
  const { publica } = await searchParams;
  const sessao = await sessaoBase();
  if (publica !== '1' && sessao) redirect(await areaInicialDoContexto(sessao.ctx));
  const org = process.env.MEUNIER_ORG_ID;
  const fotos = org && process.env.DATABASE_URL ? await fotosPublicadas(obterPool(), org) : [];
  return (
    <>
      <AvisoProvisorio />
      <section className="hero hero-fundo hero-carrossel" aria-labelledby="titulo">
        <CarrosselInicio fotos={fotos.map(foto => foto.id)} principal={fotos[0]?.principal ?? false} />
        <div className="hero-conteudo">
          <h1 id="titulo" className="hero-titulo">Onde a natureza é uma extensão da sua casa.</h1>
        </div>
      </section>
    </>
  );
}
