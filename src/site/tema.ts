/** Preferência de tema, guardada por navegador. Só vale nas telas logadas; o site público fica sempre claro. */
export const COOKIE_TEMA = 'gp-tema';
export type Tema = 'claro' | 'escuro';
export const lerTema = (valor: string | undefined): Tema => (valor === 'escuro' ? 'escuro' : 'claro');
