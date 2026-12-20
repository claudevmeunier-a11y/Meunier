import type { CategoriaFoodTruck } from '../servicos/food_truck';

export const CATEGORIAS_FT: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];
export const NOME_GRUPO_FT: Record<CategoriaFoodTruck, string> = { salgado: 'Salgados', doce: 'Doce', livre: 'Livre' };

/** Estado de cada vaga: ocupadas, reservadas pela fila e livres (mesma conta do servidor). */
export function estadosDasVagas(ocupadas: number, reservadas: number, limite: number): ('ocupado' | 'reservado' | 'livre')[] {
  return Array.from({ length: limite }, (_, i) => (i < ocupadas ? 'ocupado' : i < ocupadas + reservadas ? 'reservado' : 'livre'));
}

/** Barra segmentada de vagas do dia, compartilhada pelo portal do fornecedor e pela Administração. */
export function BarraVagasFoodTruck({
  livres, ocupadas, reservas, limites,
}: {
  /** Vagas por dia em cada categoria (Parametrização). */
  limites: Record<CategoriaFoodTruck, number>;
  livres: Record<CategoriaFoodTruck, number> | undefined;
  ocupadas: Record<CategoriaFoodTruck, number>;
  reservas: Record<CategoriaFoodTruck, number>;
}) {
  return (
    <>
      <div className="ft-barra-vagas" role="img" aria-label={`Vagas: ${CATEGORIAS_FT.map((c) => `${NOME_GRUPO_FT[c]} ${livres?.[c] ?? 0} de ${limites[c]} livres`).join(', ')}`}>
        {CATEGORIAS_FT.map((c) => <span key={`r-${c}`} className={`ft-bv-rotulo ft-bv-${c}`}>{NOME_GRUPO_FT[c]}</span>)}
        {CATEGORIAS_FT.map((c) => (
          <span key={`s-${c}`} className={`ft-bv-segmentos ft-bv-${c}`}>
            {estadosDasVagas(ocupadas[c], reservas[c], limites[c]).map((e, i) => <span key={i} className={`ft-segmento ft-segmento-${e} ft-segmento-categoria-${c}`} />)}
          </span>
        ))}
        {CATEGORIAS_FT.map((c) => <span key={`l-${c}`} className={`ft-bv-livres ft-bv-${c}`}>{livres?.[c] ?? 0} de {limites[c]} {limites[c] > 1 ? 'livres' : 'livre'}</span>)}
      </div>
      <p className="ft-bv-legenda">
        <span><i className="ft-segmento ft-segmento-livre" />Disponível (contorno)</span>
        <span><i className="ft-segmento ft-segmento-ocupado ft-segmento-categoria-salgado" />Ocupada (cor da categoria)</span>
        {CATEGORIAS_FT.some((c) => reservas[c] > 0) && <span><i className="ft-segmento ft-segmento-reservado" />Reservada pela fila</span>}
      </p>
    </>
  );
}
