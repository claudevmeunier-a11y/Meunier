import { CONTEUDO } from '../../site/conteudo';
import { PARAMETROS_PADRAO, type ParametrosFoodTruck } from '../food_truck_parametros';
import type { ContextoPublicacao } from './food_truck';
import { CORES_PADRAO, type TipoCor } from './cores';

export const URL_PORTAL = 'https://www.goldenpark.eco.br';

/** Parâmetros vigentes usados nas publicações do Food Truck: horário de funcionamento e local institucional oficial. */
export function contextoFoodTruck(cores: Record<TipoCor, string> = { ...CORES_PADRAO }, p: Pick<ParametrosFoodTruck, 'horaInicio' | 'horaFim'> = PARAMETROS_PADRAO): ContextoPublicacao {
  return {
    horario: { inicio: `${p.horaInicio}:00`, fim: `${p.horaFim}:00` },
    local: `${CONTEUDO.nomeOficial}, ${CONTEUDO.endereco}`,
    nomeInstitucional: CONTEUDO.nomeOficial,
    urlPortal: URL_PORTAL,
    cores,
  };
}
