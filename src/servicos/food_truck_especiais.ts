/** Exceções nominais autorizadas: compromissos especiais da Associação, fora das quatro vagas do Food Truck. */
const PADRAO_ESPECIAL = '(^|[^[:alnum:]])(cido[^[:alnum:]]+verd[[:alnum:]]*|c[ií]cero[^[:alnum:]]+(da[^[:alnum:]]+)?pamonha|pamonha[^[:alnum:]]+(do[^[:alnum:]]+)?c[ií]cero)([^[:alnum:]]|$)';

/** Expressões SQL internas, nunca fornecidas pelo usuário. Também reconhece o cadastro vinculado a um título abreviado. */
export function fornecedorEspecialSQL(organizacao: string, usuario: string, nome = 'NULL::text'): string {
  return `(coalesce(${nome}, '') ~* '${PADRAO_ESPECIAL}' OR EXISTS (
    SELECT 1 FROM servicos.fichas_food_truck especial_ficha
     WHERE especial_ficha.organizacao_id = ${organizacao}
       AND especial_ficha.usuario_id = ${usuario}
       AND especial_ficha.nome ~* '${PADRAO_ESPECIAL}'
  ))`;
}

export function nomeFornecedorEspecial(nome: string): boolean {
  const texto = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(?:cido\W+verd\w*|cicero\W+(?:da\W+)?pamonha|pamonha\W+(?:do\W+)?cicero)\b/.test(texto);
}
