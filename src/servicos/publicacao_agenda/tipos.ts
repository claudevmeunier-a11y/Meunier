/** Publicação pronta para a Agenda, independente de como será sincronizada. */
export type Publicacao = {
  titulo: string;
  descricao: string;
  /** YYYY-MM-DD */
  data: string;
  /** HH:MM, fuso America/Sao_Paulo */
  inicio: string;
  fim: string;
  local: string | null;
  colorId: string | null;
};
