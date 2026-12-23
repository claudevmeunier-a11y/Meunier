import { ErroValidacao } from '../nucleo/erros';

/** Regra única de senha do sistema (todos os perfis): mínimo de 6 caracteres, com ao menos uma letra e um número. */
export const SENHA_MINIMO = 6;
export const MENSAGEM_REGRA_SENHA = 'A senha deve ter pelo menos 6 caracteres, com letras e números';
export const ROTULO_REGRA_SENHA = 'mínimo 6 caracteres, com letras e números';

export function senhaValida(senha: string): boolean {
  return senha.length >= SENHA_MINIMO && /\p{L}/u.test(senha) && /\d/.test(senha);
}

export function validarSenhaNova(senha: string): void {
  if (!senhaValida(senha)) throw new ErroValidacao(MENSAGEM_REGRA_SENHA);
}
