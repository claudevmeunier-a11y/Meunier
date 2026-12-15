import { CONTEUDO } from '../../site/conteudo';
import { HORARIO_FOOD_TRUCK } from '../agenda_google';
import type { ContextoPublicacao } from './food_truck';
import { CORES_PADRAO, type TipoCor } from './cores';

export const URL_PORTAL = 'https://www.goldenpark.eco.br';

/** Parâmetros vigentes usados nas publicações do Food Truck: horário de funcionamento e local institucional oficial. */
export function contextoFoodTruck(cores: Record<TipoCor, string> = { ...CORES_PADRAO }): ContextoPublicacao {
  return {
    horario: { inicio: HORARIO_FOOD_TRUCK.inicio, fim: HORARIO_FOOD_TRUCK.fim },
    local: `${CONTEUDO.nomeOficial}, ${CONTEUDO.endereco}`,
    nomeInstitucional: CONTEUDO.nomeOficial,
    urlPortal: URL_PORTAL,
    cores,
  };
}
