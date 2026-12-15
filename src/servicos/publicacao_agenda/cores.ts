/**
 * Cores de evento (colorId) da API do Google Calendar, conforme a paleta padrão de eventos
 * publicada em GET /colors: 3 Uva (roxo), 4 Flamingo (rosa), 6 Tangerina (laranja), 8 Grafite (cinza), 9 Mirtilo (azul).
 * A identificação é conferida contra a API na homologação antes do uso em produção.
 */
export const COR_EVENTO = {
  food_truck_salgado: '6',
  food_truck_doce: '4',
  restaurante: '9',
  evento_social: '3',
  institucional: '8',
} as const;
export type TipoCorEvento = keyof typeof COR_EVENTO;
